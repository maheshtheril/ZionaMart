export type PaymentMethod = "UPI" | "COD" | "KHATA";

export type OrderStatus =
  | "PLACED"
  | "PACKING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type DeliveryMode = "EXPRESS" | "SLOT" | "PICKUP";

/**
 * Mirrors ZionaPOS Tenant model with added online storefront settings.
 */
export interface StoreTenant {
  id: string;
  slug: string;
  businessName: string;
  tagline: string;
  establishedYear?: number;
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
}

/**
 * Represents a customer-selectable pack size or unit (e.g., 500g, 1kg, 1 Box).
 * Maps cleanly to ZionaPOS baseUnit / altUnit / conversionFactor.
 */
export interface PackVariant {
  id: string;
  label: string; // e.g. "500 g", "1 kg", "5 kg Bag"
  quantityMultiplier: number; // in baseUnit (e.g., 0.5 for 500g when baseUnit is KG)
  costPrice?: number;
  mrp: number;
  sellingPrice: number;
  stockCount: number;
  lowStockThreshold?: number;
}

/**
 * Mirrors ZionaPOS Product model enriched with online storefront display & variants.
 */
export interface GroceryProduct {
  id: string;
  tenantId: string;
  name: string;
  brand: string;
  category: string;
  subCategory?: string;
  barcode?: string;
  hsnCode: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  altUnit?: string;
  conversionFactor?: number;
  mrp: number;
  sellingPrice: number;
  gstRate: number;
  currentStock: number;
  isFeatured?: boolean;
  isOrganic?: boolean;
  isLooseItem?: boolean;
  searchKeywords: string[];
  emoji: string;
  imageUrl?: string;
  bgTint: string;
  isActive?: boolean;
  zionaPosProductId?: string;
  variants: PackVariant[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  brand: string;
  category: string;
  variantLabel: string;
  emoji: string;
  imageUrl?: string;
  bgTint: string;
  mrp: number;
  sellingPrice: number;
  quantity: number;
}

export interface DeliverySlot {
  id: string;
  mode: DeliveryMode;
  title: string;
  subtitle: string;
  dayLabel: string;
  feeOverride?: number;
  spotsLeft: number;
}

export interface CustomerAddress {
  label: "Home" | "Office" | "Other";
  recipientName: string;
  phone: string;
  flatAndBuilding: string;
  streetArea: string;
  landmark?: string;
  pincode: string;
}

export interface OnlineOrderItem {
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
}

export interface OnlineOrder {
  id: string;
  orderNumber: string;
  tenantSlug: string;
  tenantName: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  deliveryMode: DeliveryMode;
  deliverySlotLabel: string;
  paymentMethod: PaymentMethod;
  paymentStatus: "PAID" | "PENDING_VERIFICATION" | "PAY_ON_DELIVERY" | "KHATA_CREDIT" | "FAILED";
  customer: CustomerAddress;
  items: OnlineOrderItem[];
  mrpTotal: number;
  itemsTotal: number;
  totalSavings: number;
  deliveryFee: number;
  grandTotal: number;
  notes?: string;
  upiLink?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentFailureReason?: string;
  paidAt?: string;
}

export type PurchasePaymentStatus = "PAID" | "CREDIT" | "PARTIAL";

export type StockMovementType =
  | "PURCHASE_IN"
  | "ORDER_OUT"
  | "ORDER_CANCEL_IN"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "WASTAGE_OUT"
  | "POS_SYNC";

export interface SupplierRecord {
  id: string;
  name: string;
  phone?: string;
  gstin?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
}

export interface PurchaseItemRecord {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  costPrice: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
  newMrp?: number;
  newSellingPrice?: number;
}

export interface PurchaseInvoiceRecord {
  id: string;
  supplierId?: string;
  supplierName: string;
  supplierGstin?: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  paymentStatus: PurchasePaymentStatus;
  notes?: string;
  createdAt: string;
  items: PurchaseItemRecord[];
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  unitCost?: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface AdminOverviewStats {
  activeProducts: number;
  archivedProducts: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  totalStockUnits: number;
  retailInventoryValue: number;
  costInventoryValue: number;
  recentPurchaseSpend30d: number;
  zionaPosSyncConfigured: boolean;
}
