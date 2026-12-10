import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrderById, updateOrderStatus } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const UpdateStatusSchema = z.object({
  status: z.enum([
    "PLACED",
    "PACKING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
});

export async function GET(
  _req: NextRequest,
  context: { params: { orderId: string } }
) {
  const order = await getOrderById(context.params.orderId);
  if (!order) {
    return NextResponse.json(
      { success: false, error: "Order not found" },
      { status: 404 }
    );
  }
  return NextResponse.json({ success: true, order });
}

export async function PATCH(
  req: NextRequest,
  context: { params: { orderId: string } }
) {
  try {
    const body = await req.json();
    const parsed = UpdateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid status value" },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatus(
      context.params.orderId,
      parsed.data.status
    );
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, order: updated });
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 }
    );
  }
}
