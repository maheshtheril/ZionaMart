import { NextRequest, NextResponse } from "next/server";
import { StockMovementType } from "@prisma/client";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import { listStockMovements } from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set<StockMovementType>([
  "PURCHASE_IN",
  "ORDER_OUT",
  "ORDER_CANCEL_IN",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "WASTAGE_OUT",
  "POS_SYNC",
]);

export async function GET(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const sp = req.nextUrl.searchParams;
    const rawType = sp.get("type") as StockMovementType | null;
    const movements = await listStockMovements(context.params.slug, {
      variantId: sp.get("variantId") ?? undefined,
      type: rawType && ALLOWED_TYPES.has(rawType) ? rawType : undefined,
      limit: Number(sp.get("limit") ?? "100") || 100,
    });
    return NextResponse.json({ success: true, movements });
  } catch (err) {
    return adminErrorResponse(err, "Failed to load stock movement ledger");
  }
}
