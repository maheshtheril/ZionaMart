import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canAccessOrder, getStaffSession } from "@/lib/auth";
import {
  getOrderById,
  markOrderPaymentPaid,
  updateOrderStatus,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const PatchOrderSchema = z.union([
  z.object({
    status: z.enum([
      "PLACED",
      "PACKING",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
    ]),
  }),
  z.object({
    action: z.literal("MARK_PAID"),
  }),
]);

export async function GET(
  req: NextRequest,
  context: { params: { orderId: string } }
) {
  const order = await getOrderById(context.params.orderId);
  if (!order) {
    return NextResponse.json(
      { success: false, error: "Order not found" },
      { status: 404 }
    );
  }

  const queryToken = req.nextUrl.searchParams.get("token");
  if (
    !canAccessOrder({
      orderId: order.id,
      tenantSlug: order.tenantSlug,
      queryToken,
    })
  ) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  return NextResponse.json({ success: true, order });
}

export async function PATCH(
  req: NextRequest,
  context: { params: { orderId: string } }
) {
  try {
    const existing = await getOrderById(context.params.orderId);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    const staff = getStaffSession(existing.tenantSlug);
    if (!staff) {
      return NextResponse.json(
        { success: false, error: "Staff authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = PatchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid update payload" },
        { status: 400 }
      );
    }

    const result =
      "action" in parsed.data
        ? await markOrderPaymentPaid(existing.id)
        : await updateOrderStatus(existing.id, parsed.data.status);

    if (result.error || !result.order) {
      return NextResponse.json(
        { success: false, error: result.error || "Unable to update order" },
        { status: result.statusCode ?? 400 }
      );
    }

    return NextResponse.json({ success: true, order: result.order });
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 }
    );
  }
}
