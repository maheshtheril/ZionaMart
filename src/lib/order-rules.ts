import crypto from "crypto";
import { OrderStatus } from "./types";

const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["PACKING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
  PACKING: ["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function mergeOrderItems(
  items: { productId: string; variantId: string; quantity: number }[]
): { productId: string; variantId: string; quantity: number }[] {
  const byKey = new Map<
    string,
    { productId: string; variantId: string; quantity: number }
  >();

  for (const item of items) {
    if (item.quantity <= 0) continue;
    const key = `${item.productId}::${item.variantId}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      byKey.set(key, {
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) =>
    a.variantId.localeCompare(b.variantId)
  );
}

export function generateOrderNumber(tenantSlug: string, now = new Date()): string {
  const prefix =
    tenantSlug
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase() || "ZMT";
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ZM-${prefix}-${yy}${mm}${dd}-${rand}`;
}
