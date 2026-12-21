import { Prisma } from "@prisma/client";
import { promises as fs } from "fs";
import path from "path";
import {
  getDeliverySlotsForTenant,
  getProductsForTenant,
  STORE_TENANTS,
} from "./mock-stores";
import {
  assertDatabaseReadyForProduction,
  DEFAULT_TX_OPTIONS,
  isDatabaseConfigured,
  prisma,
} from "./prisma";
import {
  canTransitionOrderStatus,
  generateOrderNumber,
  mergeOrderItems,
  roundMoney,
} from "./order-rules";
import {
  DeliverySlot,
  GroceryProduct,
  OnlineOrder,
  OrderStatus,
  StoreTenant,
} from "./types";
import { isRazorpayConfigured } from "./razorpay";
import { buildUpiPaymentLink } from "./upi";
import { invalidateStorefrontCache } from "./cache-invalidate";
import { computeProductTotalBaseStock } from "./inventory-rules";

const DATA_DIR = path.join(process.cwd(), ".data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

let memoryOrders: OnlineOrder[] = [];
let dbSeedPromise: Promise<void> | null = null;
let dbSeedVerified = false;

class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderValidationError";
  }
}

async function readOrdersFile(): Promise<OnlineOrder[]> {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as OnlineOrder[];
    if (Array.isArray(parsed)) {
      memoryOrders = parsed;
      return parsed;
    }
    return memoryOrders;
  } catch {
    return memoryOrders;
  }
}

async function writeOrdersFile(orders: OnlineOrder[]): Promise<void> {
  memoryOrders = orders;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2), "utf-8");
  } catch {
    // Keep memoryOrders if running in a read-only environment
  }
}

/**
 * Ensures a newly created Neon/PostgreSQL database has the initial demo stores & catalog
 * on first boot if no tenants exist yet.
 */
async function ensureSeededIfEmpty(): Promise<void> {
  if (dbSeedVerified) return;
  if (dbSeedPromise) return dbSeedPromise;

  dbSeedPromise = (async () => {
    const count = await prisma.storeTenant.count();
    if (count > 0) {
      dbSeedVerified = true;
      return;
    }

    for (const tenant of STORE_TENANTS) {
      await prisma.storeTenant.create({
        data: {
          id: tenant.id,
          slug: tenant.slug,
          businessName: tenant.businessName,
          tagline: tenant.tagline,
          establishedYear: tenant.establishedYear,
          areaLabel: tenant.areaLabel,
          city: tenant.city,
          address: tenant.address,
          phone: tenant.phone,
          whatsappNumber: tenant.whatsappNumber,
          upiId: tenant.upiId,
          serviceablePincodes: tenant.serviceablePincodes,
          accentColor: tenant.accentColor,
          accentDarkColor: tenant.accentDarkColor,
          badgeText: tenant.badgeText,
          expressMinutes: tenant.expressMinutes,
          freeDeliveryAbove: tenant.freeDeliveryAbove,
          deliveryFee: tenant.deliveryFee,
          minOrderAmount: tenant.minOrderAmount,
          supportsKhata: tenant.supportsKhata,
          rating: tenant.rating,
          reviewCount: tenant.reviewCount,
        },
      });

      const products = getProductsForTenant(tenant.slug);
      for (const product of products) {
        await prisma.groceryProduct.create({
          data: {
            id: product.id,
            tenantId: tenant.id,
            name: product.name,
            brand: product.brand,
            category: product.category,
            hsnCode: product.hsnCode,
            baseUnit: product.baseUnit,
            mrp: product.mrp,
            sellingPrice: product.sellingPrice,
            gstRate: product.gstRate,
            currentStock: product.currentStock,
            isFeatured: Boolean(product.isFeatured),
            isOrganic: Boolean(product.isOrganic),
            isLooseItem: Boolean(product.isLooseItem),
            searchKeywords: product.searchKeywords,
            emoji: product.emoji,
            imageUrl: product.imageUrl ?? null,
            bgTint: product.bgTint,
            variants: {
              create: product.variants.map((v, i) => ({
                id: v.id,
                label: v.label,
                quantityMultiplier: v.quantityMultiplier,
                mrp: v.mrp,
                sellingPrice: v.sellingPrice,
                stockCount: v.stockCount,
                sortOrder: i,
              })),
            },
          },
        });
      }
    }
    dbSeedVerified = true;
  })().finally(() => {
    dbSeedPromise = null;
  });

  return dbSeedPromise;
}

export function mapDbTenant(row: {
  id: string;
  slug: string;
  businessName: string;
  tagline: string;
  establishedYear: number | null;
  areaLabel: string;
  city: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  upiId: string;
  serviceablePincodes: string[];
  accentColor: string;
  accentDarkColor: string;
  badgeText: string;
  expressMinutes: number;
  freeDeliveryAbove: number;
  deliveryFee: number;
  minOrderAmount: number;
  supportsKhata: boolean;
  rating: number;
  reviewCount: number;
}): StoreTenant {
  return {
    id: row.id,
    slug: row.slug,
    businessName: row.businessName,
    tagline: row.tagline,
    establishedYear: row.establishedYear ?? undefined,
    areaLabel: row.areaLabel,
    city: row.city,
    address: row.address,
    phone: row.phone,
    whatsappNumber: row.whatsappNumber,
    upiId: row.upiId,
    serviceablePincodes: row.serviceablePincodes,
    accentColor: row.accentColor,
    accentDarkColor: row.accentDarkColor,
    badgeText: row.badgeText,
    expressMinutes: row.expressMinutes,
    freeDeliveryAbove: row.freeDeliveryAbove,
    deliveryFee: row.deliveryFee,
    minOrderAmount: row.minOrderAmount,
    supportsKhata: row.supportsKhata,
    rating: row.rating,
    reviewCount: row.reviewCount,
  };
}

function mapDbOrder(row: {
  id: string;
  orderNumber: string;
  tenantSlug: string;
  tenantName: string;
  createdAt: Date;
  updatedAt: Date;
  status: string;
  deliveryMode: string;
  deliverySlotLabel: string;
  paymentMethod: string;
  paymentStatus: string;
  addressLabel: string;
  recipientName: string;
  phone: string;
  flatAndBuilding: string;
  streetArea: string;
  landmark: string | null;
  pincode: string;
  mrpTotal: number;
  itemsTotal: number;
  totalSavings: number;
  deliveryFee: number;
  grandTotal: number;
  notes: string | null;
  upiLink: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paymentFailureReason: string | null;
  paidAt: Date | null;
  items: {
    productId: string;
    variantId: string;
    name: string;
    brand: string;
    variantLabel: string;
    quantity: number;
    mrp: number;
    unitPrice: number;
    lineTotal: number;
    emoji: string;
  }[];
}): OnlineOrder {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    tenantSlug: row.tenantSlug,
    tenantName: row.tenantName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    status: row.status as OrderStatus,
    deliveryMode: row.deliveryMode as OnlineOrder["deliveryMode"],
    deliverySlotLabel: row.deliverySlotLabel,
    paymentMethod: row.paymentMethod as OnlineOrder["paymentMethod"],
    paymentStatus: row.paymentStatus as OnlineOrder["paymentStatus"],
    customer: {
      label: (row.addressLabel as OnlineOrder["customer"]["label"]) || "Home",
      recipientName: row.recipientName,
      phone: row.phone,
      flatAndBuilding: row.flatAndBuilding,
      streetArea: row.streetArea,
      landmark: row.landmark ?? undefined,
      pincode: row.pincode,
    },
    items: row.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      brand: item.brand,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      mrp: item.mrp,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      emoji: item.emoji,
    })),
    mrpTotal: row.mrpTotal,
    itemsTotal: row.itemsTotal,
    totalSavings: row.totalSavings,
    deliveryFee: row.deliveryFee,
    grandTotal: row.grandTotal,
    notes: row.notes ?? undefined,
    upiLink: row.upiLink ?? undefined,
    razorpayOrderId: row.razorpayOrderId ?? undefined,
    razorpayPaymentId: row.razorpayPaymentId ?? undefined,
    paymentFailureReason: row.paymentFailureReason ?? undefined,
    paidAt: row.paidAt ? row.paidAt.toISOString() : undefined,
  };
}

/**
 * ZionaMart Store Repository.
 * Uses Neon PostgreSQL via Prisma when DATABASE_URL is configured;
 * falls back to local JSON + sample catalog when DATABASE_URL is absent.
 */
export async function listTenants(): Promise<StoreTenant[]> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    return STORE_TENANTS;
  }

  await ensureSeededIfEmpty();
  const rows = await prisma.storeTenant.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(mapDbTenant);
}

export async function getTenantBySlug(slug: string): Promise<StoreTenant | null> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    return STORE_TENANTS.find((t) => t.slug === slug) ?? null;
  }

  await ensureSeededIfEmpty();
  const row = await prisma.storeTenant.findUnique({ where: { slug } });
  if (!row || !row.isActive) return null;
  return mapDbTenant(row);
}

export function mapDbProduct(p: {
  id: string;
  tenantId: string;
  zionaPosProductId?: string | null;
  name: string;
  brand: string;
  category: string;
  subCategory: string | null;
  barcode: string | null;
  hsnCode: string;
  baseUnit: string;
  altUnit: string | null;
  conversionFactor: number | null;
  mrp: number;
  sellingPrice: number;
  gstRate: number;
  currentStock: number;
  isFeatured: boolean;
  isOrganic: boolean;
  isLooseItem: boolean;
  searchKeywords: string[];
  emoji: string;
  imageUrl: string | null;
  bgTint: string;
  isActive?: boolean;
  variants: {
    id: string;
    label: string;
    quantityMultiplier: number;
    costPrice?: number;
    mrp: number;
    sellingPrice: number;
    stockCount: number;
    lowStockThreshold?: number;
  }[];
}): GroceryProduct {
  return {
    id: p.id,
    tenantId: p.tenantId,
    zionaPosProductId: p.zionaPosProductId ?? undefined,
    name: p.name,
    brand: p.brand,
    category: p.category,
    subCategory: p.subCategory ?? undefined,
    barcode: p.barcode ?? undefined,
    hsnCode: p.hsnCode,
    baseUnit: p.baseUnit as GroceryProduct["baseUnit"],
    altUnit: p.altUnit ?? undefined,
    conversionFactor: p.conversionFactor ?? undefined,
    mrp: p.mrp,
    sellingPrice: p.sellingPrice,
    gstRate: p.gstRate,
    currentStock: p.currentStock,
    isFeatured: p.isFeatured,
    isOrganic: p.isOrganic,
    isLooseItem: p.isLooseItem,
    searchKeywords: p.searchKeywords,
    emoji: p.emoji,
    imageUrl: p.imageUrl ?? undefined,
    bgTint: p.bgTint,
    isActive: p.isActive ?? true,
    variants: p.variants.map((v) => ({
      id: v.id,
      label: v.label,
      quantityMultiplier: v.quantityMultiplier,
      costPrice: v.costPrice ?? 0,
      mrp: v.mrp,
      sellingPrice: v.sellingPrice,
      stockCount: v.stockCount,
      lowStockThreshold: v.lowStockThreshold ?? 5,
    })),
  };
}

export async function getStoreCatalog(slug: string): Promise<{
  tenant: StoreTenant;
  products: GroceryProduct[];
  slots: DeliverySlot[];
} | null> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    const tenant = STORE_TENANTS.find((t) => t.slug === slug);
    if (!tenant) return null;
    return {
      tenant,
      products: getProductsForTenant(tenant.slug),
      slots: getDeliverySlotsForTenant(tenant),
    };
  }

  await ensureSeededIfEmpty();
  const row = await prisma.storeTenant.findUnique({
    where: { slug },
    include: {
      products: {
        where: { isActive: true },
        include: {
          variants: { orderBy: { sortOrder: "asc" } },
        },
        orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
      },
    },
  });

  if (!row || !row.isActive) return null;
  const tenant = mapDbTenant(row);

  return {
    tenant,
    products: row.products.map(mapDbProduct),
    slots: getDeliverySlotsForTenant(tenant),
  };
}

export interface CatalogPageResult {
  tenant: StoreTenant;
  slots: DeliverySlot[];
  products: GroceryProduct[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export async function getStoreCatalogPage(params: {
  slug: string;
  category?: string;
  q?: string;
  onlyOrganic?: boolean;
  onlyDeals?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<CatalogPageResult | null> {
  assertDatabaseReadyForProduction();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(80, Math.max(12, params.pageSize ?? 40));
  const category = params.category?.trim();
  const query = params.q?.trim();

  if (!isDatabaseConfigured()) {
    const tenant = STORE_TENANTS.find((t) => t.slug === params.slug);
    if (!tenant) return null;
    let filtered = getProductsForTenant(tenant.slug);
    if (category && category !== "All") {
      filtered = filtered.filter((p) => p.category === category);
    }
    if (params.onlyOrganic) {
      filtered = filtered.filter((p) => p.isOrganic);
    }
    if (params.onlyDeals) {
      filtered = filtered.filter((p) => p.mrp > p.sellingPrice);
    }
    if (query) {
      const q = query.toLowerCase();
      filtered = filtered.filter((p) =>
        [p.name, p.brand, p.category, p.barcode ?? "", ...p.searchKeywords]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }
    const start = (page - 1) * pageSize;
    const products = filtered.slice(start, start + pageSize);
    return {
      tenant,
      slots: getDeliverySlotsForTenant(tenant),
      products,
      totalCount: filtered.length,
      page,
      pageSize,
      hasMore: start + products.length < filtered.length,
    };
  }

  let tenantRow = await prisma.storeTenant.findUnique({
    where: { slug: params.slug },
  });
  if (!tenantRow) {
    await ensureSeededIfEmpty();
    tenantRow = await prisma.storeTenant.findUnique({
      where: { slug: params.slug },
    });
  }
  if (!tenantRow || !tenantRow.isActive) return null;

  const tenant = mapDbTenant(tenantRow);
  const resolvedTenantId = tenant.id;

  const where: Prisma.GroceryProductWhereInput = {
    tenantId: resolvedTenantId,
    isActive: true,
  };

  if (category && category !== "All") {
    where.category = category;
  }
  if (params.onlyOrganic) {
    where.isOrganic = true;
  }
  if (query) {
    const tokens = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { brand: { contains: query, mode: "insensitive" } },
      { category: { contains: query, mode: "insensitive" } },
      { barcode: { contains: query, mode: "insensitive" } },
      ...(tokens.length > 0 ? [{ searchKeywords: { hasSome: tokens } }] : []),
    ];
  }

  if (params.onlyDeals) {
    const dealRows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM grocery_products
      WHERE "tenantId" = ${resolvedTenantId} AND "isActive" = true AND mrp > "sellingPrice"
    `;
    where.id = { in: dealRows.map((d) => d.id) };
  }

  const [totalCount, rows] = await Promise.all([
    prisma.groceryProduct.count({ where }),
    prisma.groceryProduct.findMany({
      where,
      include: {
        variants: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const products = rows.map(mapDbProduct);
  return {
    tenant,
    slots: getDeliverySlotsForTenant(tenant),
    products,
    totalCount,
    page,
    pageSize,
    hasMore: (page - 1) * pageSize + products.length < totalCount,
  };
}

export async function listOrdersForTenant(slug: string): Promise<OnlineOrder[]> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    return orders
      .filter((o) => o.tenantSlug === slug)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  const rows = await prisma.onlineOrder.findMany({
    where: { tenantSlug: slug },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(mapDbOrder);
}

export async function listOrdersForCustomerIds(
  slug: string,
  orderIds: string[]
): Promise<OnlineOrder[]> {
  assertDatabaseReadyForProduction();
  if (orderIds.length === 0) return [];

  const allowed = new Set(orderIds);
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    return orders
      .filter((o) => o.tenantSlug === slug && allowed.has(o.id))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  const rows = await prisma.onlineOrder.findMany({
    where: {
      tenantSlug: slug,
      id: { in: orderIds },
    },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(mapDbOrder);
}

export async function getOrderById(orderId: string): Promise<OnlineOrder | null> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    return (
      orders.find((o) => o.id === orderId || o.orderNumber === orderId) ?? null
    );
  }

  const row = await prisma.onlineOrder.findFirst({
    where: {
      OR: [{ id: orderId }, { orderNumber: orderId }],
    },
    include: { items: true },
  });
  return row ? mapDbOrder(row) : null;
}

export async function createOnlineOrder(input: {
  tenantSlug: string;
  slotId: string;
  paymentMethod: OnlineOrder["paymentMethod"];
  customer: OnlineOrder["customer"];
  items: { productId: string; variantId: string; quantity: number }[];
  notes?: string;
}): Promise<{ order?: OnlineOrder; error?: string; statusCode?: number }> {
  assertDatabaseReadyForProduction();

  const mergedItems = mergeOrderItems(input.items);
  if (mergedItems.length === 0) {
    return { error: "Your cart is empty", statusCode: 400 };
  }

  const tenant = await getTenantBySlug(input.tenantSlug);
  if (!tenant) {
    return { error: "Store not found", statusCode: 404 };
  }

  const slots = getDeliverySlotsForTenant(tenant);
  const selectedSlot = slots.find((s) => s.id === input.slotId);
  if (!selectedSlot) {
    return { error: "Selected delivery slot is invalid or unavailable", statusCode: 400 };
  }

  if (input.paymentMethod === "KHATA" && !tenant.supportsKhata) {
    return {
      error: "Monthly Khata credit is not enabled for this store",
      statusCode: 400,
    };
  }

  const paymentStatus: OnlineOrder["paymentStatus"] =
    input.paymentMethod === "UPI"
      ? "PENDING_VERIFICATION"
      : input.paymentMethod === "KHATA"
      ? "KHATA_CREDIT"
      : "PAY_ON_DELIVERY";

  if (!isDatabaseConfigured()) {
    const products = getProductsForTenant(tenant.slug);
    const resolvedItems: OnlineOrder["items"] = [];
    let mrpTotal = 0;
    let itemsTotal = 0;

    for (const reqItem of mergedItems) {
      const product = products.find((p) => p.id === reqItem.productId);
      const variant = product?.variants.find((v) => v.id === reqItem.variantId);
      if (!product || !variant) {
        return {
          error: `Item ${reqItem.productId} is no longer available`,
          statusCode: 400,
        };
      }
      if (variant.stockCount < reqItem.quantity) {
        return {
          error: `Only ${variant.stockCount} packs left for ${product.name} (${variant.label})`,
          statusCode: 409,
        };
      }

      const lineTotal = roundMoney(variant.sellingPrice * reqItem.quantity);
      mrpTotal = roundMoney(mrpTotal + variant.mrp * reqItem.quantity);
      itemsTotal = roundMoney(itemsTotal + lineTotal);

      resolvedItems.push({
        productId: product.id,
        variantId: variant.id,
        name: product.name,
        brand: product.brand,
        variantLabel: variant.label,
        quantity: reqItem.quantity,
        mrp: variant.mrp,
        unitPrice: variant.sellingPrice,
        lineTotal,
        emoji: product.emoji,
      });
    }

    if (itemsTotal < tenant.minOrderAmount) {
      return {
        error: `Minimum order value for ${tenant.businessName} is ₹${tenant.minOrderAmount}`,
        statusCode: 400,
      };
    }

    const deliveryFee =
      selectedSlot.feeOverride !== undefined
        ? selectedSlot.feeOverride
        : itemsTotal >= tenant.freeDeliveryAbove
        ? 0
        : tenant.deliveryFee;

    const grandTotal = roundMoney(itemsTotal + deliveryFee);
    const totalSavings = roundMoney(Math.max(0, mrpTotal - itemsTotal));

    const existing = await readOrdersFile();
    const orderNumber = generateOrderNumber(tenant.slug);
    const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();

    const upiLink =
      input.paymentMethod === "UPI" && !isRazorpayConfigured()
        ? buildUpiPaymentLink({
            upiId: tenant.upiId,
            payeeName: tenant.businessName,
            amount: grandTotal,
            transactionNote: `Order ${orderNumber}`,
            transactionRef: orderNumber,
          })
        : undefined;

    const order: OnlineOrder = {
      id,
      orderNumber,
      tenantSlug: tenant.slug,
      tenantName: tenant.businessName,
      createdAt: now,
      updatedAt: now,
      status: "PLACED",
      deliveryMode: selectedSlot.mode,
      deliverySlotLabel: `${selectedSlot.dayLabel} • ${selectedSlot.title}`,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      customer: input.customer,
      items: resolvedItems,
      mrpTotal,
      itemsTotal,
      totalSavings,
      deliveryFee,
      grandTotal,
      notes: input.notes,
      upiLink,
    };

    await writeOrdersFile([order, ...existing]);
    return { order };
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const productIds = Array.from(new Set(mergedItems.map((i) => i.productId)));
      const rows = await tx.groceryProduct.findMany({
        where: { tenantId: tenant.id, id: { in: productIds }, isActive: true },
        include: { variants: { orderBy: { sortOrder: "asc" } } },
      });
      const products = rows.map(mapDbProduct);

      const resolvedItems: OnlineOrder["items"] = [];
      const stockMovements: {
        productId: string;
        variantId: string;
        productName: string;
        variantLabel: string;
        quantity: number;
        previousStock: number;
        newStock: number;
      }[] = [];
      let mrpTotal = 0;
      let itemsTotal = 0;

      for (const reqItem of mergedItems) {
        const product = products.find((p) => p.id === reqItem.productId);
        const variant = product?.variants.find((v) => v.id === reqItem.variantId);
        if (!product || !variant) {
          throw new OrderValidationError(
            `Item ${reqItem.productId} is no longer available`
          );
        }

        // Atomic conditional stock decrement prevents negative inventory under concurrency
        const stockUpdate = await tx.packVariant.updateMany({
          where: {
            id: variant.id,
            productId: product.id,
            stockCount: { gte: reqItem.quantity },
          },
          data: { stockCount: { decrement: reqItem.quantity } },
        });

        if (stockUpdate.count !== 1) {
          throw new OrderValidationError(
            `Only ${Math.max(0, variant.stockCount)} packs left for ${product.name} (${variant.label})`
          );
        }

        stockMovements.push({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: variant.label,
          quantity: reqItem.quantity,
          previousStock: variant.stockCount,
          newStock: variant.stockCount - reqItem.quantity,
        });

        const lineTotal = roundMoney(variant.sellingPrice * reqItem.quantity);
        mrpTotal = roundMoney(mrpTotal + variant.mrp * reqItem.quantity);
        itemsTotal = roundMoney(itemsTotal + lineTotal);

        resolvedItems.push({
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          brand: product.brand,
          variantLabel: variant.label,
          quantity: reqItem.quantity,
          mrp: variant.mrp,
          unitPrice: variant.sellingPrice,
          lineTotal,
          emoji: product.emoji,
        });
      }

      if (itemsTotal < tenant.minOrderAmount) {
        throw new OrderValidationError(
          `Minimum order value for ${tenant.businessName} is ₹${tenant.minOrderAmount}`
        );
      }

      const deliveryFee =
        selectedSlot.feeOverride !== undefined
          ? selectedSlot.feeOverride
          : itemsTotal >= tenant.freeDeliveryAbove
          ? 0
          : tenant.deliveryFee;

      const grandTotal = roundMoney(itemsTotal + deliveryFee);
      const totalSavings = roundMoney(Math.max(0, mrpTotal - itemsTotal));

      const orderNumber = generateOrderNumber(tenant.slug);
      const upiLink =
        input.paymentMethod === "UPI" && !isRazorpayConfigured()
          ? buildUpiPaymentLink({
              upiId: tenant.upiId,
              payeeName: tenant.businessName,
              amount: grandTotal,
              transactionNote: `Order ${orderNumber}`,
              transactionRef: orderNumber,
            })
          : null;

      const orderRow = await tx.onlineOrder.create({
        data: {
          orderNumber,
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          tenantName: tenant.businessName,
          status: "PLACED",
          deliveryMode: selectedSlot.mode,
          deliverySlotLabel: `${selectedSlot.dayLabel} • ${selectedSlot.title}`,
          paymentMethod: input.paymentMethod,
          paymentStatus,
          recipientName: input.customer.recipientName,
          phone: input.customer.phone,
          addressLabel: input.customer.label,
          flatAndBuilding: input.customer.flatAndBuilding,
          streetArea: input.customer.streetArea,
          landmark: input.customer.landmark ?? null,
          pincode: input.customer.pincode,
          mrpTotal,
          itemsTotal,
          totalSavings,
          deliveryFee,
          grandTotal,
          notes: input.notes ?? null,
          upiLink,
          items: {
            create: resolvedItems.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              name: item.name,
              brand: item.brand,
              variantLabel: item.variantLabel,
              quantity: item.quantity,
              mrp: item.mrp,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal,
              emoji: item.emoji,
            })),
          },
        },
        include: { items: true },
      });

      await tx.stockMovement.createMany({
        data: stockMovements.map((m) => ({
          tenantId: tenant.id,
          productId: m.productId,
          variantId: m.variantId,
          productName: m.productName,
          variantLabel: m.variantLabel,
          type: "ORDER_OUT",
          quantityDelta: -m.quantity,
          previousStock: m.previousStock,
          newStock: m.newStock,
          referenceType: "ORDER",
          referenceId: orderRow.id,
          notes: `Online order ${orderNumber}`,
          createdBy: "CUSTOMER",
        })),
      });

      for (const pid of productIds) {
        const latestVariants = await tx.packVariant.findMany({
          where: { productId: pid },
          select: { stockCount: true, quantityMultiplier: true },
        });
        await tx.groceryProduct.update({
          where: { id: pid },
          data: { currentStock: computeProductTotalBaseStock(latestVariants) },
        });
      }

      return orderRow;
    }, DEFAULT_TX_OPTIONS);

    invalidateStorefrontCache();
    return { order: mapDbOrder(created) };
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return { error: err.message, statusCode: 409 };
    }
    throw err;
  }
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus
): Promise<{ order?: OnlineOrder; error?: string; statusCode?: number }> {
  assertDatabaseReadyForProduction();

  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { error: "Order not found", statusCode: 404 };

    const current = orders[idx];
    if (!canTransitionOrderStatus(current.status, nextStatus)) {
      return {
        error: `Cannot change order from ${current.status} to ${nextStatus}`,
        statusCode: 409,
      };
    }

    const updated: OnlineOrder = {
      ...current,
      status: nextStatus,
      paymentStatus:
        nextStatus === "DELIVERED" && current.paymentMethod !== "KHATA"
          ? "PAID"
          : current.paymentStatus,
      updatedAt: new Date().toISOString(),
    };

    orders[idx] = updated;
    await writeOrdersFile(orders);
    return { order: updated };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.onlineOrder.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!current) {
        throw new OrderValidationError("ORDER_NOT_FOUND");
      }

      const currentStatus = current.status as OrderStatus;
      if (!canTransitionOrderStatus(currentStatus, nextStatus)) {
        throw new OrderValidationError(
          `Cannot change order from ${currentStatus} to ${nextStatus}`
        );
      }

      if (currentStatus === nextStatus) {
        return current;
      }

      // Guard against concurrent status updates (prevents double-restocking on cancel)
      const guard = await tx.onlineOrder.updateMany({
        where: { id: orderId, status: current.status },
        data: {
          status: nextStatus,
          paymentStatus:
            nextStatus === "DELIVERED" && current.paymentMethod !== "KHATA"
              ? "PAID"
              : current.paymentStatus,
        },
      });

      if (guard.count !== 1) {
        throw new OrderValidationError(
          "Order status changed concurrently; please refresh and retry"
        );
      }

      if (nextStatus === "CANCELLED") {
        const sortedItems = [...current.items].sort((a, b) =>
          a.variantId.localeCompare(b.variantId)
        );
        const affectedProductIds = new Set<string>();
        for (const item of sortedItems) {
          const updatedVariant = await tx.packVariant
            .update({
              where: { id: item.variantId },
              data: { stockCount: { increment: item.quantity } },
              select: { stockCount: true },
            })
            .catch(() => null);

          if (updatedVariant) {
            affectedProductIds.add(item.productId);
            await tx.stockMovement.create({
              data: {
                tenantId: current.tenantId,
                productId: item.productId,
                variantId: item.variantId,
                productName: item.name,
                variantLabel: item.variantLabel,
                type: "ORDER_CANCEL_IN",
                quantityDelta: item.quantity,
                previousStock: updatedVariant.stockCount - item.quantity,
                newStock: updatedVariant.stockCount,
                referenceType: "ORDER",
                referenceId: current.id,
                notes: `Restocked from cancelled order ${current.orderNumber}`,
                createdBy: "STAFF",
              },
            });
          }
        }
        for (const pid of Array.from(affectedProductIds)) {
          const latestVariants = await tx.packVariant.findMany({
            where: { productId: pid },
            select: { stockCount: true, quantityMultiplier: true },
          });
          await tx.groceryProduct.update({
            where: { id: pid },
            data: { currentStock: computeProductTotalBaseStock(latestVariants) },
          });
        }
      }

      const refreshed = await tx.onlineOrder.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      return refreshed!;
    }, DEFAULT_TX_OPTIONS);

    if (nextStatus === "CANCELLED") {
      invalidateStorefrontCache();
    }
    return { order: mapDbOrder(updated) };
  } catch (err) {
    if (err instanceof OrderValidationError) {
      if (err.message === "ORDER_NOT_FOUND") {
        return { error: "Order not found", statusCode: 404 };
      }
      return { error: err.message, statusCode: 409 };
    }
    throw err;
  }
}

export async function markOrderPaymentPaid(
  orderId: string
): Promise<{ order?: OnlineOrder; error?: string; statusCode?: number }> {
  assertDatabaseReadyForProduction();

  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { error: "Order not found", statusCode: 404 };
    const current = orders[idx];
    if (current.status === "CANCELLED") {
      return { error: "Cannot mark a cancelled order as paid", statusCode: 409 };
    }
    const updated: OnlineOrder = {
      ...current,
      paymentStatus: "PAID",
      updatedAt: new Date().toISOString(),
    };
    orders[idx] = updated;
    await writeOrdersFile(orders);
    return { order: updated };
  }

  const current = await prisma.onlineOrder.findUnique({ where: { id: orderId } });
  if (!current) return { error: "Order not found", statusCode: 404 };
  if (current.status === "CANCELLED") {
    return { error: "Cannot mark a cancelled order as paid", statusCode: 409 };
  }

  const updated = await prisma.onlineOrder.update({
    where: { id: orderId },
    data: {
      paymentStatus: "PAID",
      paymentFailureReason: null,
      paidAt: current.paidAt ?? new Date(),
    },
    include: { items: true },
  });
  return { order: mapDbOrder(updated) };
}

export async function getOrderByRazorpayOrderId(
  razorpayOrderId: string
): Promise<OnlineOrder | null> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    return orders.find((o) => o.razorpayOrderId === razorpayOrderId) ?? null;
  }

  const row = await prisma.onlineOrder.findUnique({
    where: { razorpayOrderId },
    include: { items: true },
  });
  return row ? mapDbOrder(row) : null;
}

export async function attachRazorpayOrderId(
  orderId: string,
  razorpayOrderId: string
): Promise<OnlineOrder | null> {
  assertDatabaseReadyForProduction();
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return null;
    const updated: OnlineOrder = {
      ...orders[idx],
      razorpayOrderId,
      paymentStatus:
        orders[idx].paymentStatus === "FAILED"
          ? "PENDING_VERIFICATION"
          : orders[idx].paymentStatus,
      paymentFailureReason: undefined,
      updatedAt: new Date().toISOString(),
    };
    orders[idx] = updated;
    await writeOrdersFile(orders);
    return updated;
  }

  const current = await prisma.onlineOrder.findUnique({ where: { id: orderId } });
  if (!current) return null;

  const updated = await prisma.onlineOrder.update({
    where: { id: orderId },
    data: {
      razorpayOrderId,
      paymentStatus:
        current.paymentStatus === "FAILED"
          ? "PENDING_VERIFICATION"
          : current.paymentStatus,
      paymentFailureReason: null,
    },
    include: { items: true },
  });
  return mapDbOrder(updated);
}

export async function markRazorpayPaymentPaid(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
}): Promise<{ order?: OnlineOrder; error?: string; statusCode?: number }> {
  assertDatabaseReadyForProduction();

  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === params.orderId);
    if (idx === -1) return { error: "Order not found", statusCode: 404 };
    const current = orders[idx];
    if (current.status === "CANCELLED") {
      return { error: "Cannot mark a cancelled order as paid", statusCode: 409 };
    }
    if (
      current.razorpayOrderId &&
      current.razorpayOrderId !== params.razorpayOrderId
    ) {
      return { error: "Razorpay order mismatch", statusCode: 409 };
    }
    if (current.paymentStatus === "PAID") {
      return { order: current };
    }
    const updated: OnlineOrder = {
      ...current,
      paymentStatus: "PAID",
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      paymentFailureReason: undefined,
      paidAt: current.paidAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    orders[idx] = updated;
    await writeOrdersFile(orders);
    return { order: updated };
  }

  const current = await prisma.onlineOrder.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });
  if (!current) return { error: "Order not found", statusCode: 404 };
  if (current.status === "CANCELLED") {
    return { error: "Cannot mark a cancelled order as paid", statusCode: 409 };
  }
  if (
    current.razorpayOrderId &&
    current.razorpayOrderId !== params.razorpayOrderId
  ) {
    return { error: "Razorpay order mismatch", statusCode: 409 };
  }
  if (current.paymentStatus === "PAID") {
    return { order: mapDbOrder(current) };
  }

  const updated = await prisma.onlineOrder.update({
    where: { id: params.orderId },
    data: {
      paymentStatus: "PAID",
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      paymentFailureReason: null,
      paidAt: new Date(),
    },
    include: { items: true },
  });
  return { order: mapDbOrder(updated) };
}

export async function markRazorpayPaymentFailed(params: {
  orderId: string;
  razorpayOrderId?: string;
  reason: string;
}): Promise<OnlineOrder | null> {
  assertDatabaseReadyForProduction();
  const cleanReason = params.reason.trim().slice(0, 240) || "Payment failed";

  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === params.orderId);
    if (idx === -1) return null;
    const current = orders[idx];
    if (current.paymentStatus === "PAID" || current.status === "CANCELLED") {
      return current;
    }
    if (
      params.razorpayOrderId &&
      current.razorpayOrderId &&
      current.razorpayOrderId !== params.razorpayOrderId
    ) {
      return current;
    }
    const updated: OnlineOrder = {
      ...current,
      paymentStatus: "FAILED",
      paymentFailureReason: cleanReason,
      updatedAt: new Date().toISOString(),
    };
    orders[idx] = updated;
    await writeOrdersFile(orders);
    return updated;
  }

  const current = await prisma.onlineOrder.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });
  if (!current) return null;
  if (current.paymentStatus === "PAID" || current.status === "CANCELLED") {
    return mapDbOrder(current);
  }
  if (
    params.razorpayOrderId &&
    current.razorpayOrderId &&
    current.razorpayOrderId !== params.razorpayOrderId
  ) {
    return mapDbOrder(current);
  }

  const updated = await prisma.onlineOrder.update({
    where: { id: params.orderId },
    data: {
      paymentStatus: "FAILED",
      paymentFailureReason: cleanReason,
    },
    include: { items: true },
  });
  return mapDbOrder(updated);
}
