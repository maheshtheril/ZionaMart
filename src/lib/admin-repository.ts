import crypto from "node:crypto";
import { Prisma, PurchasePaymentStatus, StockMovementType } from "@prisma/client";
import { isZionaPosSyncConfigured } from "./auth";
import { invalidateStorefrontCache } from "./cache-invalidate";
import {
  calculatePurchaseLineTotals,
  computeProductTotalBaseStock,
  ParsedCatalogCsvRow,
} from "./inventory-rules";
import { roundMoney } from "./order-rules";
import {
  assertDatabaseReadyForProduction,
  DEFAULT_TX_OPTIONS,
  isDatabaseConfigured,
  prisma,
} from "./prisma";
import { mapDbProduct, mapDbTenant } from "./store-repository";
import {
  AdminOverviewStats,
  GroceryProduct,
  PurchaseInvoiceRecord,
  StockMovementRecord,
  StoreTenant,
  SupplierRecord,
} from "./types";

export class AdminDomainError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AdminDomainError";
    this.statusCode = statusCode;
  }
}

function requireDb(): void {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    throw new AdminDomainError(
      "PostgreSQL database is required for inventory and purchase management.",
      503
    );
  }
}

async function resolveActiveTenant(slug: string) {
  requireDb();
  const tenant = await prisma.storeTenant.findUnique({ where: { slug } });
  if (!tenant || !tenant.isActive) {
    throw new AdminDomainError("Store not found", 404);
  }
  return tenant;
}

function buildSearchKeywords(input: {
  name: string;
  brand: string;
  category: string;
  barcode?: string;
}): string[] {
  const words = `${input.name} ${input.brand} ${input.category} ${input.barcode ?? ""}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
  return Array.from(new Set(words)).slice(0, 24);
}

const CATEGORY_VISUALS: Record<string, { emoji: string; bgTint: string }> = {
  "Fruits & Vegetables": { emoji: "🥬", bgTint: "#dcfce7" },
  "Staples, Rice & Dal": { emoji: "🌾", bgTint: "#fef3c7" },
  "Dairy & Bakery": { emoji: "🥛", bgTint: "#dbeafe" },
  "Oils & Ghee": { emoji: "🫒", bgTint: "#fef9c3" },
  "Tea, Coffee & Beverages": { emoji: "☕", bgTint: "#ede9fe" },
  "Snacks & Gourmet": { emoji: "🍪", bgTint: "#ffedd5" },
  "Personal Care & Beauty": { emoji: "🧴", bgTint: "#fce7f3" },
  "Cleaning & Household": { emoji: "🧽", bgTint: "#e0f2fe" },
};

function defaultVisualsForCategory(category: string): {
  emoji: string;
  bgTint: string;
} {
  return CATEGORY_VISUALS[category] ?? { emoji: "🛒", bgTint: "#f1f5f9" };
}

export async function getAdminOverview(slug: string): Promise<{
  tenant: StoreTenant;
  stats: AdminOverviewStats;
}> {
  const tenantRow = await resolveActiveTenant(slug);
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    activeProducts,
    archivedProducts,
    variants,
    purchaseAgg,
  ] = await Promise.all([
    prisma.groceryProduct.count({
      where: { tenantId: tenantRow.id, isActive: true },
    }),
    prisma.groceryProduct.count({
      where: { tenantId: tenantRow.id, isActive: false },
    }),
    prisma.packVariant.findMany({
      where: { product: { tenantId: tenantRow.id, isActive: true } },
      select: {
        stockCount: true,
        lowStockThreshold: true,
        costPrice: true,
        sellingPrice: true,
      },
    }),
    prisma.purchaseInvoice.aggregate({
      where: { tenantId: tenantRow.id, invoiceDate: { gte: since30d } },
      _sum: { grandTotal: true },
    }),
  ]);

  let lowStockVariants = 0;
  let outOfStockVariants = 0;
  let totalStockUnits = 0;
  let retailInventoryValue = 0;
  let costInventoryValue = 0;

  for (const v of variants) {
    const qty = Math.max(0, v.stockCount);
    totalStockUnits += qty;
    retailInventoryValue += qty * v.sellingPrice;
    costInventoryValue += qty * v.costPrice;
    if (qty === 0) {
      outOfStockVariants += 1;
    } else if (qty <= v.lowStockThreshold) {
      lowStockVariants += 1;
    }
  }

  return {
    tenant: mapDbTenant(tenantRow),
    stats: {
      activeProducts,
      archivedProducts,
      lowStockVariants,
      outOfStockVariants,
      totalStockUnits,
      retailInventoryValue: roundMoney(retailInventoryValue),
      costInventoryValue: roundMoney(costInventoryValue),
      recentPurchaseSpend30d: roundMoney(purchaseAgg._sum.grandTotal ?? 0),
      zionaPosSyncConfigured: isZionaPosSyncConfigured(),
    },
  };
}

export async function listAdminProducts(params: {
  slug: string;
  q?: string;
  category?: string;
  status?: "active" | "archived" | "all";
  stockFilter?: "all" | "low" | "out";
  page?: number;
  pageSize?: number;
}): Promise<{
  products: GroceryProduct[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}> {
  const tenantRow = await resolveActiveTenant(params.slug);
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 40));

  const where: Prisma.GroceryProductWhereInput = {
    tenantId: tenantRow.id,
  };

  if (params.status === "active") {
    where.isActive = true;
  } else if (params.status === "archived") {
    where.isActive = false;
  }

  if (params.category && params.category !== "All") {
    where.category = params.category;
  }

  const query = params.q?.trim();
  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { brand: { contains: query, mode: "insensitive" } },
      { category: { contains: query, mode: "insensitive" } },
      { barcode: { contains: query, mode: "insensitive" } },
    ];
  }

  if (params.stockFilter === "out") {
    where.variants = { some: { stockCount: 0 } };
  } else if (params.stockFilter === "low") {
    where.variants = { some: { stockCount: { gt: 0, lte: 5 } } };
  }

  const [totalCount, rows] = await Promise.all([
    prisma.groceryProduct.count({ where }),
    prisma.groceryProduct.findMany({
      where,
      include: { variants: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const products = rows.map(mapDbProduct);
  return {
    products,
    totalCount,
    page,
    pageSize,
    hasMore: (page - 1) * pageSize + products.length < totalCount,
  };
}

export interface UpsertAdminProductInput {
  id?: string;
  zionaPosProductId?: string;
  name: string;
  brand: string;
  category: string;
  subCategory?: string;
  barcode?: string;
  hsnCode: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  gstRate: number;
  isFeatured?: boolean;
  isOrganic?: boolean;
  isLooseItem?: boolean;
  isActive?: boolean;
  emoji?: string;
  imageUrl?: string;
  bgTint?: string;
  variants: {
    id?: string;
    label: string;
    quantityMultiplier: number;
    costPrice: number;
    mrp: number;
    sellingPrice: number;
    stockCount: number;
    lowStockThreshold?: number;
  }[];
}

export async function upsertAdminProduct(
  slug: string,
  input: UpsertAdminProductInput,
  createdBy: "STAFF" | "ZIONAPOS" = "STAFF"
): Promise<GroceryProduct> {
  const tenantRow = await resolveActiveTenant(slug);
  if (!input.variants || input.variants.length === 0) {
    throw new AdminDomainError("At least one pack variant is required");
  }

  for (const v of input.variants) {
    if (v.sellingPrice > v.mrp) {
      throw new AdminDomainError(
        `Selling price (${v.sellingPrice}) cannot exceed MRP (${v.mrp}) for variant "${v.label}"`
      );
    }
  }

  const primaryVariant = input.variants[0];
  const visuals = defaultVisualsForCategory(input.category);
  const productId = input.id?.trim() || `${slug}-${crypto.randomUUID().slice(0, 8)}`;
  const keywords = buildSearchKeywords({
    name: input.name,
    brand: input.brand,
    category: input.category,
    barcode: input.barcode,
  });

  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.groceryProduct.findFirst({
      where: { id: productId, tenantId: tenantRow.id },
      include: { variants: true },
    });

    const existingVariantMap = new Map(
      (existing?.variants ?? []).map((v) => [v.id, v])
    );

    const preparedVariants = input.variants.map((v, idx) => ({
      id: v.id?.trim() || `${productId}-v${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
      label: v.label.trim(),
      quantityMultiplier: Math.max(0.01, v.quantityMultiplier),
      costPrice: roundMoney(Math.max(0, v.costPrice)),
      mrp: roundMoney(v.mrp),
      sellingPrice: roundMoney(v.sellingPrice),
      stockCount: Math.max(0, Math.trunc(v.stockCount)),
      lowStockThreshold: Math.max(0, Math.trunc(v.lowStockThreshold ?? 5)),
      sortOrder: idx,
    }));

    const totalBaseStock = computeProductTotalBaseStock(preparedVariants);

    if (!existing) {
      const created = await tx.groceryProduct.create({
        data: {
          id: productId,
          tenantId: tenantRow.id,
          zionaPosProductId: input.zionaPosProductId?.trim() || null,
          name: input.name.trim(),
          brand: input.brand.trim(),
          category: input.category.trim(),
          subCategory: input.subCategory?.trim() || null,
          barcode: input.barcode?.trim() || null,
          hsnCode: input.hsnCode.trim() || "0000",
          baseUnit: input.baseUnit,
          mrp: roundMoney(primaryVariant.mrp),
          sellingPrice: roundMoney(primaryVariant.sellingPrice),
          gstRate: Math.max(0, Math.min(28, input.gstRate)),
          currentStock: totalBaseStock,
          isFeatured: Boolean(input.isFeatured),
          isOrganic: Boolean(input.isOrganic),
          isLooseItem: Boolean(input.isLooseItem),
          isActive: input.isActive ?? true,
          searchKeywords: keywords,
          emoji: input.emoji?.trim() || visuals.emoji,
          imageUrl: input.imageUrl?.trim() || null,
          bgTint: input.bgTint?.trim() || visuals.bgTint,
          variants: { create: preparedVariants },
        },
        include: { variants: { orderBy: { sortOrder: "asc" } } },
      });

      const movements = preparedVariants
        .filter((v) => v.stockCount > 0)
        .map((v) => ({
          tenantId: tenantRow.id,
          productId: created.id,
          variantId: v.id,
          productName: created.name,
          variantLabel: v.label,
          type: (createdBy === "ZIONAPOS"
            ? "POS_SYNC"
            : "ADJUSTMENT_IN") as StockMovementType,
          quantityDelta: v.stockCount,
          previousStock: 0,
          newStock: v.stockCount,
          unitCost: v.costPrice || null,
          referenceType: createdBy === "ZIONAPOS" ? "ZIONAPOS" : "MANUAL",
          referenceId: created.id,
          notes: "Opening stock on product creation",
          createdBy,
        }));

      if (movements.length > 0) {
        await tx.stockMovement.createMany({ data: movements });
      }
      return created;
    }

    const keepIds = new Set(preparedVariants.map((v) => v.id));
    const removedIds = existing.variants
      .filter((v) => !keepIds.has(v.id))
      .map((v) => v.id);

    if (removedIds.length > 0) {
      await tx.packVariant.deleteMany({
        where: { id: { in: removedIds }, productId: existing.id },
      });
    }

    for (const v of preparedVariants) {
      const prev = existingVariantMap.get(v.id);
      if (prev) {
        await tx.packVariant.update({
          where: { id: v.id },
          data: {
            label: v.label,
            quantityMultiplier: v.quantityMultiplier,
            costPrice: v.costPrice,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            stockCount: v.stockCount,
            lowStockThreshold: v.lowStockThreshold,
            sortOrder: v.sortOrder,
          },
        });
        const delta = v.stockCount - prev.stockCount;
        if (delta !== 0) {
          await tx.stockMovement.create({
            data: {
              tenantId: tenantRow.id,
              productId: existing.id,
              variantId: v.id,
              productName: input.name.trim(),
              variantLabel: v.label,
              type:
                createdBy === "ZIONAPOS"
                  ? "POS_SYNC"
                  : delta > 0
                  ? "ADJUSTMENT_IN"
                  : "ADJUSTMENT_OUT",
              quantityDelta: delta,
              previousStock: prev.stockCount,
              newStock: v.stockCount,
              unitCost: v.costPrice || null,
              referenceType: createdBy === "ZIONAPOS" ? "ZIONAPOS" : "MANUAL",
              referenceId: existing.id,
              notes: "Updated via product editor",
              createdBy,
            },
          });
        }
      } else {
        await tx.packVariant.create({
          data: { ...v, productId: existing.id },
        });
        if (v.stockCount > 0) {
          await tx.stockMovement.create({
            data: {
              tenantId: tenantRow.id,
              productId: existing.id,
              variantId: v.id,
              productName: input.name.trim(),
              variantLabel: v.label,
              type: createdBy === "ZIONAPOS" ? "POS_SYNC" : "ADJUSTMENT_IN",
              quantityDelta: v.stockCount,
              previousStock: 0,
              newStock: v.stockCount,
              unitCost: v.costPrice || null,
              referenceType: createdBy === "ZIONAPOS" ? "ZIONAPOS" : "MANUAL",
              referenceId: existing.id,
              notes: "New variant opening stock",
              createdBy,
            },
          });
        }
      }
    }

    return tx.groceryProduct.update({
      where: { id: existing.id },
      data: {
        zionaPosProductId:
          input.zionaPosProductId?.trim() ?? existing.zionaPosProductId,
        name: input.name.trim(),
        brand: input.brand.trim(),
        category: input.category.trim(),
        subCategory: input.subCategory?.trim() || null,
        barcode: input.barcode?.trim() || null,
        hsnCode: input.hsnCode.trim() || "0000",
        baseUnit: input.baseUnit,
        mrp: roundMoney(primaryVariant.mrp),
        sellingPrice: roundMoney(primaryVariant.sellingPrice),
        gstRate: Math.max(0, Math.min(28, input.gstRate)),
        currentStock: totalBaseStock,
        isFeatured: Boolean(input.isFeatured),
        isOrganic: Boolean(input.isOrganic),
        isLooseItem: Boolean(input.isLooseItem),
        isActive: input.isActive ?? existing.isActive,
        searchKeywords: keywords,
        emoji: input.emoji?.trim() || existing.emoji,
        imageUrl: input.imageUrl?.trim() || null,
        bgTint: input.bgTint?.trim() || existing.bgTint,
      },
      include: { variants: { orderBy: { sortOrder: "asc" } } },
    });
  }, DEFAULT_TX_OPTIONS);

  invalidateStorefrontCache();
  return mapDbProduct(saved);
}

export async function bulkUpdateProductsStatus(
  slug: string,
  params: {
    action: "ACTIVATE" | "ARCHIVE" | "ARCHIVE_IMPORTED";
    productIds?: string[];
  }
): Promise<{ updatedCount: number }> {
  const tenantRow = await resolveActiveTenant(slug);

  let where: Prisma.GroceryProductWhereInput = { tenantId: tenantRow.id };
  let isActive = true;

  if (params.action === "ARCHIVE_IMPORTED") {
    where = {
      tenantId: tenantRow.id,
      OR: [
        { id: { contains: "-of-" } },
        { id: { startsWith: "everything2u-" } },
      ],
      zionaPosProductId: null,
    };
    isActive = false;
  } else {
    if (!params.productIds || params.productIds.length === 0) {
      throw new AdminDomainError("No products selected");
    }
    where = {
      tenantId: tenantRow.id,
      id: { in: params.productIds },
    };
    isActive = params.action === "ACTIVATE";
  }

  const res = await prisma.groceryProduct.updateMany({
    where,
    data: { isActive },
  });

  invalidateStorefrontCache();
  return { updatedCount: res.count };
}

export async function adjustVariantStock(
  slug: string,
  input: {
    variantId: string;
    mode: "DELTA" | "SET";
    value: number;
    type: "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "WASTAGE_OUT";
    notes?: string;
  }
): Promise<{ previousStock: number; newStock: number }> {
  const tenantRow = await resolveActiveTenant(slug);

  const result = await prisma.$transaction(async (tx) => {
    const variant = await tx.packVariant.findFirst({
      where: { id: input.variantId, product: { tenantId: tenantRow.id } },
      include: { product: true },
    });
    if (!variant) {
      throw new AdminDomainError("Product variant not found", 404);
    }

    const prev = variant.stockCount;
    const rawNext =
      input.mode === "SET"
        ? Math.trunc(input.value)
        : prev + Math.trunc(input.value);

    if (rawNext < 0) {
      throw new AdminDomainError(
        `Cannot reduce stock below 0 (current stock: ${prev})`,
        409
      );
    }

    const delta = rawNext - prev;
    if (delta === 0) {
      return { previousStock: prev, newStock: prev };
    }

    const guarded = await tx.packVariant.updateMany({
      where: { id: variant.id, stockCount: prev },
      data: { stockCount: rawNext },
    });
    if (guarded.count !== 1) {
      throw new AdminDomainError(
        "Stock changed concurrently; please refresh and retry",
        409
      );
    }

    const allVariants = await tx.packVariant.findMany({
      where: { productId: variant.productId },
      select: { stockCount: true, quantityMultiplier: true },
    });
    await tx.groceryProduct.update({
      where: { id: variant.productId },
      data: { currentStock: computeProductTotalBaseStock(allVariants) },
    });

    const movementType: StockMovementType =
      input.type === "WASTAGE_OUT"
        ? "WASTAGE_OUT"
        : delta > 0
        ? "ADJUSTMENT_IN"
        : "ADJUSTMENT_OUT";

    await tx.stockMovement.create({
      data: {
        tenantId: tenantRow.id,
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.product.name,
        variantLabel: variant.label,
        type: movementType,
        quantityDelta: delta,
        previousStock: prev,
        newStock: rawNext,
        unitCost: variant.costPrice || null,
        referenceType: "MANUAL",
        notes: input.notes?.trim() || "Manual stock adjustment",
        createdBy: "STAFF",
      },
    });

    return { previousStock: prev, newStock: rawNext };
  }, DEFAULT_TX_OPTIONS);

  invalidateStorefrontCache();
  return result;
}

export async function listSuppliers(slug: string): Promise<SupplierRecord[]> {
  const tenantRow = await resolveActiveTenant(slug);
  const rows = await prisma.supplier.findMany({
    where: { tenantId: tenantRow.id, isActive: true },
    orderBy: { name: "asc" },
  });
  return rows.map((s) => ({
    id: s.id,
    name: s.name,
    phone: s.phone ?? undefined,
    gstin: s.gstin ?? undefined,
    address: s.address ?? undefined,
    notes: s.notes ?? undefined,
    isActive: s.isActive,
  }));
}

export async function listPurchases(
  slug: string,
  limit = 40
): Promise<PurchaseInvoiceRecord[]> {
  const tenantRow = await resolveActiveTenant(slug);
  const rows = await prisma.purchaseInvoice.findMany({
    where: { tenantId: tenantRow.id },
    include: { items: true },
    orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
    take: Math.min(100, Math.max(1, limit)),
  });

  return rows.map((p) => ({
    id: p.id,
    supplierId: p.supplierId ?? undefined,
    supplierName: p.supplierName,
    supplierGstin: p.supplierGstin ?? undefined,
    invoiceNumber: p.invoiceNumber,
    invoiceDate: p.invoiceDate.toISOString(),
    subtotal: p.subtotal,
    gstTotal: p.gstTotal,
    grandTotal: p.grandTotal,
    paymentStatus: p.paymentStatus,
    notes: p.notes ?? undefined,
    createdAt: p.createdAt.toISOString(),
    items: p.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      variantLabel: i.variantLabel,
      quantity: i.quantity,
      costPrice: i.costPrice,
      gstRate: i.gstRate,
      gstAmount: i.gstAmount,
      lineTotal: i.lineTotal,
      newMrp: i.newMrp ?? undefined,
      newSellingPrice: i.newSellingPrice ?? undefined,
    })),
  }));
}

export interface CreatePurchaseInput {
  supplierName: string;
  supplierPhone?: string;
  supplierGstin?: string;
  invoiceNumber: string;
  invoiceDate?: string;
  paymentStatus: PurchasePaymentStatus;
  notes?: string;
  items: {
    variantId: string;
    quantity: number;
    costPrice: number;
    gstRate: number;
    newMrp?: number;
    newSellingPrice?: number;
  }[];
}

export async function createPurchaseInvoice(
  slug: string,
  input: CreatePurchaseInput
): Promise<PurchaseInvoiceRecord> {
  const tenantRow = await resolveActiveTenant(slug);
  if (!input.items || input.items.length === 0) {
    throw new AdminDomainError("Add at least one item to the purchase bill");
  }

  const supplierName = input.supplierName.trim();
  const invoiceNumber = input.invoiceNumber.trim();
  const parsedDate = input.invoiceDate ? new Date(input.invoiceDate) : new Date();
  if (Number.isNaN(parsedDate.getTime())) {
    throw new AdminDomainError("Invalid invoice date");
  }

  const created = await prisma.$transaction(async (tx) => {
    const existingInvoice = await tx.purchaseInvoice.findUnique({
      where: {
        tenantId_invoiceNumber: {
          tenantId: tenantRow.id,
          invoiceNumber,
        },
      },
    });
    if (existingInvoice) {
      throw new AdminDomainError(
        `Invoice "${invoiceNumber}" already exists for this store`,
        409
      );
    }

    const supplier = await tx.supplier.upsert({
      where: {
        tenantId_name: {
          tenantId: tenantRow.id,
          name: supplierName,
        },
      },
      update: {
        ...(input.supplierPhone?.trim()
          ? { phone: input.supplierPhone.trim() }
          : {}),
        ...(input.supplierGstin?.trim()
          ? { gstin: input.supplierGstin.trim().toUpperCase() }
          : {}),
      },
      create: {
        tenantId: tenantRow.id,
        name: supplierName,
        phone: input.supplierPhone?.trim() || null,
        gstin: input.supplierGstin?.trim().toUpperCase() || null,
      },
    });

    const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
    const dbVariants = await tx.packVariant.findMany({
      where: { id: { in: variantIds }, product: { tenantId: tenantRow.id } },
      include: { product: true },
    });
    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    let subtotal = 0;
    let gstTotal = 0;
    let grandTotal = 0;

    const preparedLines: {
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      quantity: number;
      costPrice: number;
      gstRate: number;
      gstAmount: number;
      lineTotal: number;
      newMrp: number | null;
      newSellingPrice: number | null;
      previousStock: number;
    }[] = [];

    for (const line of input.items) {
      const variant = variantMap.get(line.variantId);
      if (!variant) {
        throw new AdminDomainError(
          `Selected product variant (${line.variantId}) does not exist`,
          400
        );
      }

      const qty = Math.trunc(line.quantity);
      if (qty <= 0) {
        throw new AdminDomainError(
          `Quantity must be at least 1 for ${variant.product.name}`
        );
      }

      const resolvedMrp = line.newMrp ?? variant.mrp;
      const resolvedSelling = line.newSellingPrice ?? variant.sellingPrice;
      if (resolvedSelling > resolvedMrp) {
        throw new AdminDomainError(
          `Selling price (${resolvedSelling}) cannot exceed MRP (${resolvedMrp}) for ${variant.product.name}`
        );
      }

      const calc = calculatePurchaseLineTotals({
        quantity: qty,
        costPrice: line.costPrice,
        gstRate: line.gstRate,
      });

      subtotal = roundMoney(subtotal + calc.taxableAmount);
      gstTotal = roundMoney(gstTotal + calc.gstAmount);
      grandTotal = roundMoney(grandTotal + calc.lineTotal);

      preparedLines.push({
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.product.name,
        variantLabel: variant.label,
        quantity: qty,
        costPrice: roundMoney(line.costPrice),
        gstRate: line.gstRate,
        gstAmount: calc.gstAmount,
        lineTotal: calc.lineTotal,
        newMrp: line.newMrp !== undefined ? roundMoney(line.newMrp) : null,
        newSellingPrice:
          line.newSellingPrice !== undefined
            ? roundMoney(line.newSellingPrice)
            : null,
        previousStock: variant.stockCount,
      });
    }

    const invoice = await tx.purchaseInvoice.create({
      data: {
        tenantId: tenantRow.id,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierGstin:
          input.supplierGstin?.trim().toUpperCase() || supplier.gstin || null,
        invoiceNumber,
        invoiceDate: parsedDate,
        subtotal,
        gstTotal,
        grandTotal,
        paymentStatus: input.paymentStatus,
        notes: input.notes?.trim() || null,
        items: {
          create: preparedLines.map((l) => ({
            productId: l.productId,
            variantId: l.variantId,
            productName: l.productName,
            variantLabel: l.variantLabel,
            quantity: l.quantity,
            costPrice: l.costPrice,
            gstRate: l.gstRate,
            gstAmount: l.gstAmount,
            lineTotal: l.lineTotal,
            newMrp: l.newMrp,
            newSellingPrice: l.newSellingPrice,
          })),
        },
      },
      include: { items: true },
    });

    const affectedProductIds = new Set<string>();
    const runningVariantStock = new Map<string, number>();

    for (const l of preparedLines) {
      affectedProductIds.add(l.productId);
      const currentBefore = runningVariantStock.get(l.variantId) ?? l.previousStock;
      const updatedVariant = await tx.packVariant.update({
        where: { id: l.variantId },
        data: {
          stockCount: { increment: l.quantity },
          costPrice: l.costPrice,
          ...(l.newMrp !== null ? { mrp: l.newMrp } : {}),
          ...(l.newSellingPrice !== null
            ? { sellingPrice: l.newSellingPrice }
            : {}),
        },
        select: { stockCount: true },
      });
      runningVariantStock.set(l.variantId, updatedVariant.stockCount);

      await tx.stockMovement.create({
        data: {
          tenantId: tenantRow.id,
          productId: l.productId,
          variantId: l.variantId,
          productName: l.productName,
          variantLabel: l.variantLabel,
          type: "PURCHASE_IN",
          quantityDelta: l.quantity,
          previousStock: currentBefore,
          newStock: updatedVariant.stockCount,
          unitCost: l.costPrice,
          referenceType: "PURCHASE",
          referenceId: invoice.id,
          notes: `Purchase Bill ${invoiceNumber} (${supplier.name})`,
          createdBy: "STAFF",
        },
      });
    }

    for (const pid of Array.from(affectedProductIds)) {
      const variants = await tx.packVariant.findMany({
        where: { productId: pid },
        orderBy: { sortOrder: "asc" },
      });
      const primary = variants[0];
      await tx.groceryProduct.update({
        where: { id: pid },
        data: {
          currentStock: computeProductTotalBaseStock(variants),
          ...(primary
            ? { mrp: primary.mrp, sellingPrice: primary.sellingPrice }
            : {}),
        },
      });
    }

    return invoice;
  }, DEFAULT_TX_OPTIONS);

  invalidateStorefrontCache();
  return {
    id: created.id,
    supplierId: created.supplierId ?? undefined,
    supplierName: created.supplierName,
    supplierGstin: created.supplierGstin ?? undefined,
    invoiceNumber: created.invoiceNumber,
    invoiceDate: created.invoiceDate.toISOString(),
    subtotal: created.subtotal,
    gstTotal: created.gstTotal,
    grandTotal: created.grandTotal,
    paymentStatus: created.paymentStatus,
    notes: created.notes ?? undefined,
    createdAt: created.createdAt.toISOString(),
    items: created.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      variantLabel: i.variantLabel,
      quantity: i.quantity,
      costPrice: i.costPrice,
      gstRate: i.gstRate,
      gstAmount: i.gstAmount,
      lineTotal: i.lineTotal,
      newMrp: i.newMrp ?? undefined,
      newSellingPrice: i.newSellingPrice ?? undefined,
    })),
  };
}

export async function listStockMovements(
  slug: string,
  params?: {
    variantId?: string;
    type?: StockMovementType;
    limit?: number;
  }
): Promise<StockMovementRecord[]> {
  const tenantRow = await resolveActiveTenant(slug);
  const rows = await prisma.stockMovement.findMany({
    where: {
      tenantId: tenantRow.id,
      ...(params?.variantId ? { variantId: params.variantId } : {}),
      ...(params?.type ? { type: params.type } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(200, Math.max(10, params?.limit ?? 80)),
  });

  return rows.map((m) => ({
    id: m.id,
    productId: m.productId,
    variantId: m.variantId,
    productName: m.productName,
    variantLabel: m.variantLabel,
    type: m.type,
    quantityDelta: m.quantityDelta,
    previousStock: m.previousStock,
    newStock: m.newStock,
    unitCost: m.unitCost ?? undefined,
    referenceType: m.referenceType ?? undefined,
    referenceId: m.referenceId ?? undefined,
    notes: m.notes ?? undefined,
    createdBy: m.createdBy,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function importCatalogCsvRows(
  slug: string,
  rows: ParsedCatalogCsvRow[]
): Promise<{ importedProducts: number; importedVariants: number }> {
  const tenantRow = await resolveActiveTenant(slug);
  if (rows.length === 0) {
    return { importedProducts: 0, importedVariants: 0 };
  }

  // Group variant rows under the same product (by barcode or normalized name+brand)
  const grouped = new Map<string, ParsedCatalogCsvRow[]>();
  for (const row of rows) {
    const key = row.barcode
      ? `bc:${row.barcode}`
      : `nm:${row.name.toLowerCase()}::${row.brand.toLowerCase()}`;
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }

  let importedProducts = 0;
  let importedVariants = 0;

  for (const group of Array.from(grouped.values())) {
    const first = group[0];
    const existing = await prisma.groceryProduct.findFirst({
      where: {
        tenantId: tenantRow.id,
        ...(first.barcode
          ? { barcode: first.barcode }
          : {
              name: { equals: first.name, mode: "insensitive" },
              brand: { equals: first.brand, mode: "insensitive" },
            }),
      },
      include: { variants: true },
    });

    await upsertAdminProduct(
      slug,
      {
        id: existing?.id,
        name: first.name,
        brand: first.brand,
        category: first.category,
        barcode: first.barcode,
        hsnCode: first.hsnCode,
        baseUnit: first.baseUnit,
        gstRate: first.gstRate,
        isOrganic: first.isOrganic,
        isFeatured: first.isFeatured,
        isActive: true,
        imageUrl: first.imageUrl ?? existing?.imageUrl ?? undefined,
        variants: group.map((g) => {
          const matchedVariant = existing?.variants.find(
            (ev) => ev.label.toLowerCase() === g.variantLabel.toLowerCase()
          );
          return {
            id: matchedVariant?.id,
            label: g.variantLabel,
            quantityMultiplier: g.quantityMultiplier,
            costPrice: g.costPrice,
            mrp: g.mrp,
            sellingPrice: g.sellingPrice,
            stockCount: g.stockCount,
            lowStockThreshold: g.lowStockThreshold,
          };
        }),
      },
      "STAFF"
    );

    importedProducts += 1;
    importedVariants += group.length;
  }

  return { importedProducts, importedVariants };
}

export async function updateStoreSettings(
  slug: string,
  input: {
    businessName: string;
    tagline: string;
    phone: string;
    whatsappNumber: string;
    upiId: string;
    address: string;
    areaLabel: string;
    city: string;
    expressMinutes: number;
    deliveryFee: number;
    freeDeliveryAbove: number;
    minOrderAmount: number;
    serviceablePincodes: string[];
    supportsKhata: boolean;
  }
): Promise<StoreTenant> {
  const tenantRow = await resolveActiveTenant(slug);
  const updated = await prisma.storeTenant.update({
    where: { id: tenantRow.id },
    data: {
      businessName: input.businessName.trim(),
      tagline: input.tagline.trim(),
      phone: input.phone.trim(),
      whatsappNumber: input.whatsappNumber.replace(/\D/g, ""),
      upiId: input.upiId.trim(),
      address: input.address.trim(),
      areaLabel: input.areaLabel.trim(),
      city: input.city.trim(),
      expressMinutes: Math.max(5, Math.min(240, Math.trunc(input.expressMinutes))),
      deliveryFee: Math.max(0, Math.trunc(input.deliveryFee)),
      freeDeliveryAbove: Math.max(0, Math.trunc(input.freeDeliveryAbove)),
      minOrderAmount: Math.max(0, Math.trunc(input.minOrderAmount)),
      serviceablePincodes: input.serviceablePincodes,
      supportsKhata: input.supportsKhata,
    },
  });

  invalidateStorefrontCache();
  return mapDbTenant(updated);
}

export interface ZionaPosSyncProductPayload {
  zionaPosProductId: string;
  name: string;
  brand: string;
  category: string;
  barcode?: string;
  hsnCode?: string;
  baseUnit?: "KG" | "PCS" | "LTR" | "PKT";
  gstRate?: number;
  isActive?: boolean;
  isOrganic?: boolean;
  isFeatured?: boolean;
  imageUrl?: string;
  variants: {
    label: string;
    quantityMultiplier?: number;
    costPrice?: number;
    mrp: number;
    sellingPrice: number;
    stockCount: number;
    lowStockThreshold?: number;
  }[];
}

export async function syncZionaPosCatalog(
  slug: string,
  items: ZionaPosSyncProductPayload[]
): Promise<{ syncedCount: number }> {
  const tenantRow = await resolveActiveTenant(slug);
  let syncedCount = 0;

  for (const item of items) {
    const existing = await prisma.groceryProduct.findFirst({
      where: {
        tenantId: tenantRow.id,
        OR: [
          { zionaPosProductId: item.zionaPosProductId },
          ...(item.barcode ? [{ barcode: item.barcode }] : []),
        ],
      },
      include: { variants: true },
    });

    await upsertAdminProduct(
      slug,
      {
        id: existing?.id,
        zionaPosProductId: item.zionaPosProductId,
        name: item.name,
        brand: item.brand,
        category: item.category,
        barcode: item.barcode,
        hsnCode: item.hsnCode ?? "0000",
        baseUnit: item.baseUnit ?? "PCS",
        gstRate: item.gstRate ?? 5,
        isActive: item.isActive ?? true,
        isOrganic: item.isOrganic ?? false,
        isFeatured: item.isFeatured ?? false,
        imageUrl: item.imageUrl ?? existing?.imageUrl ?? undefined,
        variants: item.variants.map((v) => {
          const matchedVariant = existing?.variants.find(
            (ev) => ev.label.toLowerCase() === v.label.toLowerCase()
          );
          return {
            id: matchedVariant?.id,
            label: v.label,
            quantityMultiplier: v.quantityMultiplier ?? 1,
            costPrice: v.costPrice ?? matchedVariant?.costPrice ?? 0,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            stockCount: v.stockCount,
            lowStockThreshold: v.lowStockThreshold ?? 5,
          };
        }),
      },
      "ZIONAPOS"
    );

    syncedCount += 1;
  }

  return { syncedCount };
}
