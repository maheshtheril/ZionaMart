import { promises as fs } from "fs";
import path from "path";
import {
  getDeliverySlotsForTenant,
  getProductsForTenant,
  STORE_TENANTS,
} from "./mock-stores";
import { DEFAULT_TX_OPTIONS, isDatabaseConfigured, prisma } from "./prisma";
import {
  DeliverySlot,
  GroceryProduct,
  OnlineOrder,
  OrderStatus,
  StoreTenant,
} from "./types";
import { buildUpiPaymentLink } from "./upi";

const DATA_DIR = path.join(process.cwd(), ".data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

let memoryOrders: OnlineOrder[] = [];
let dbSeedPromise: Promise<void> | null = null;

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
  if (dbSeedPromise) return dbSeedPromise;

  dbSeedPromise = (async () => {
    const count = await prisma.storeTenant.count();
    if (count > 0) return;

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
  })().finally(() => {
    dbSeedPromise = null;
  });

  return dbSeedPromise;
}

function mapDbTenant(row: {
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
  };
}

/**
 * ZionaMart Store Repository.
 * Uses Neon PostgreSQL via Prisma when DATABASE_URL is configured;
 * falls back to local JSON + sample catalog when DATABASE_URL is absent.
 */
export async function listTenants(): Promise<StoreTenant[]> {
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
  if (!isDatabaseConfigured()) {
    return STORE_TENANTS.find((t) => t.slug === slug) ?? null;
  }

  await ensureSeededIfEmpty();
  const row = await prisma.storeTenant.findUnique({ where: { slug } });
  return row ? mapDbTenant(row) : null;
}

export async function getStoreCatalog(slug: string): Promise<{
  tenant: StoreTenant;
  products: GroceryProduct[];
  slots: DeliverySlot[];
} | null> {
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

  if (!row) return null;
  const tenant = mapDbTenant(row);

  const products: GroceryProduct[] = row.products.map((p) => ({
    id: p.id,
    tenantId: p.tenantId,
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
    bgTint: p.bgTint,
    variants: p.variants.map((v) => ({
      id: v.id,
      label: v.label,
      quantityMultiplier: v.quantityMultiplier,
      mrp: v.mrp,
      sellingPrice: v.sellingPrice,
      stockCount: v.stockCount,
    })),
  }));

  return {
    tenant,
    products,
    slots: getDeliverySlotsForTenant(tenant),
  };
}

export async function listOrdersForTenant(slug: string): Promise<OnlineOrder[]> {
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

export async function getOrderById(orderId: string): Promise<OnlineOrder | null> {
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
}): Promise<{ order?: OnlineOrder; error?: string }> {
  const catalog = await getStoreCatalog(input.tenantSlug);
  if (!catalog) {
    return { error: "Store not found" };
  }

  const { tenant, products, slots } = catalog;
  const selectedSlot = slots.find((s) => s.id === input.slotId) ?? slots[0];

  if (input.paymentMethod === "KHATA" && !tenant.supportsKhata) {
    return { error: "Monthly Khata credit is not enabled for this store" };
  }

  const resolvedItems: OnlineOrder["items"] = [];
  let mrpTotal = 0;
  let itemsTotal = 0;

  for (const reqItem of input.items) {
    if (reqItem.quantity <= 0) continue;
    const product = products.find((p) => p.id === reqItem.productId);
    const variant = product?.variants.find((v) => v.id === reqItem.variantId);
    if (!product || !variant) {
      return { error: `Item ${reqItem.productId} is no longer available` };
    }

    if (variant.stockCount < reqItem.quantity) {
      return {
        error: `Only ${variant.stockCount} packs left for ${product.name} (${variant.label})`,
      };
    }

    const lineTotal = variant.sellingPrice * reqItem.quantity;
    mrpTotal += variant.mrp * reqItem.quantity;
    itemsTotal += lineTotal;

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

  if (resolvedItems.length === 0) {
    return { error: "Your cart is empty" };
  }

  if (itemsTotal < tenant.minOrderAmount) {
    return {
      error: `Minimum order value for ${tenant.businessName} is ₹${tenant.minOrderAmount}`,
    };
  }

  const deliveryFee =
    selectedSlot.feeOverride !== undefined
      ? selectedSlot.feeOverride
      : itemsTotal >= tenant.freeDeliveryAbove
      ? 0
      : tenant.deliveryFee;

  const grandTotal = itemsTotal + deliveryFee;
  const totalSavings = Math.max(0, mrpTotal - itemsTotal);

  const paymentStatus: OnlineOrder["paymentStatus"] =
    input.paymentMethod === "UPI"
      ? "PENDING_VERIFICATION"
      : input.paymentMethod === "KHATA"
      ? "KHATA_CREDIT"
      : "PAY_ON_DELIVERY";

  if (!isDatabaseConfigured()) {
    const existing = await readOrdersFile();
    const orderSeq = existing.length + 1001;
    const orderNumber = `ZM-${tenant.slug.slice(0, 3).toUpperCase()}-${orderSeq}`;
    const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();

    const upiLink =
      input.paymentMethod === "UPI"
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

  const created = await prisma.$transaction(async (tx) => {
    const count = await tx.onlineOrder.count({ where: { tenantId: tenant.id } });
    const orderNumber = `ZM-${tenant.slug.slice(0, 3).toUpperCase()}-${count + 1001}`;

    const upiLink =
      input.paymentMethod === "UPI"
        ? buildUpiPaymentLink({
            upiId: tenant.upiId,
            payeeName: tenant.businessName,
            amount: grandTotal,
            transactionNote: `Order ${orderNumber}`,
            transactionRef: orderNumber,
          })
        : null;

    for (const item of resolvedItems) {
      await tx.packVariant.update({
        where: { id: item.variantId },
        data: { stockCount: { decrement: item.quantity } },
      });
    }

    return tx.onlineOrder.create({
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
  }, DEFAULT_TX_OPTIONS);

  return { order: mapDbOrder(created) };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<OnlineOrder | null> {
  if (!isDatabaseConfigured()) {
    const orders = await readOrdersFile();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return null;

    const current = orders[idx];
    const updated: OnlineOrder = {
      ...current,
      status,
      paymentStatus:
        status === "DELIVERED" && current.paymentMethod !== "KHATA"
          ? "PAID"
          : current.paymentStatus,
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
      status,
      paymentStatus:
        status === "DELIVERED" && current.paymentMethod !== "KHATA"
          ? "PAID"
          : current.paymentStatus,
    },
    include: { items: true },
  });

  return mapDbOrder(updated);
}
