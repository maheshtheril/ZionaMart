import { NextRequest, NextResponse } from "next/server";
import { canAccessOrder } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isRazorpayConfigured,
  toPaise,
} from "@/lib/razorpay";
import {
  attachRazorpayOrderId,
  getOrderById,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: { orderId: string } }
) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`rzp-init:${ip}`, 20, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many payment attempts. Please retry in ${limit.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { success: false, error: "Razorpay is not configured on the server" },
      { status: 503 }
    );
  }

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

  if (order.status === "CANCELLED") {
    return NextResponse.json(
      { success: false, error: "Cancelled orders cannot be paid" },
      { status: 409 }
    );
  }

  if (order.paymentStatus === "PAID") {
    return NextResponse.json(
      { success: false, error: "Order is already paid" },
      { status: 409 }
    );
  }

  if (order.paymentMethod !== "UPI") {
    return NextResponse.json(
      { success: false, error: "This order is not an online UPI/Razorpay order" },
      { status: 400 }
    );
  }

  const keyId = getRazorpayKeyId();
  if (!keyId) {
    return NextResponse.json(
      { success: false, error: "Razorpay key is not configured" },
      { status: 503 }
    );
  }

  try {
    // Reuse existing Razorpay order if one was already created for an unpaid attempt,
    // unless the previous attempt failed (in which case create a fresh Razorpay order).
    if (order.razorpayOrderId && order.paymentStatus !== "FAILED") {
      return NextResponse.json({
        success: true,
        razorpay: {
          keyId,
          orderId: order.razorpayOrderId,
          amount: toPaise(order.grandTotal),
          currency: "INR",
        },
      });
    }

    const rzpOrder = await createRazorpayOrder({
      amountInInr: order.grandTotal,
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        tenantSlug: order.tenantSlug,
      },
    });

    await attachRazorpayOrderId(order.id, rzpOrder.id);

    return NextResponse.json({
      success: true,
      razorpay: {
        keyId,
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to initialize Razorpay payment";
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }
}
