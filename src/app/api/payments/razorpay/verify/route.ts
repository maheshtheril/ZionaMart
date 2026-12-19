import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canAccessOrder } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  fetchRazorpayPayment,
  isRazorpayConfigured,
  toPaise,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay";
import {
  getOrderById,
  markRazorpayPaymentFailed,
  markRazorpayPaymentPaid,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const VerifySchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
  token: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`rzp-verify:${ip}`, 30, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many verification attempts. Please retry in ${limit.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { success: false, error: "Razorpay is not configured" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid Razorpay verification payload" },
        { status: 400 }
      );
    }

    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      token,
    } = parsed.data;

    const order = await getOrderById(orderId);
    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    if (
      !canAccessOrder({
        orderId: order.id,
        tenantSlug: order.tenantSlug,
        queryToken: token ?? req.nextUrl.searchParams.get("token"),
      })
    ) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (order.status === "CANCELLED") {
      return NextResponse.json(
        { success: false, error: "Cannot verify payment for a cancelled order" },
        { status: 409 }
      );
    }

    if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
      return NextResponse.json(
        { success: false, error: "Payment order mismatch" },
        { status: 400 }
      );
    }

    const validSignature = verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!validSignature) {
      return NextResponse.json(
        { success: false, error: "Invalid Razorpay payment signature" },
        { status: 400 }
      );
    }

    // Authoritatively confirm payment status & exact amount directly with Razorpay
    const payment = await fetchRazorpayPayment(razorpayPaymentId);
    const expectedPaise = toPaise(order.grandTotal);

    if (
      payment.order_id !== razorpayOrderId ||
      payment.currency !== "INR" ||
      payment.amount !== expectedPaise
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Payment amount or order reference mismatch with Razorpay",
        },
        { status: 400 }
      );
    }

    if (payment.status !== "captured" && payment.status !== "authorized") {
      await markRazorpayPaymentFailed({
        orderId: order.id,
        reason:
          payment.error_description ||
          `Payment status is ${payment.status}`,
      });
      return NextResponse.json(
        {
          success: false,
          error:
            payment.error_description ||
            `Payment not completed (status: ${payment.status})`,
        },
        { status: 409 }
      );
    }

    const result = await markRazorpayPaymentPaid({
      orderId: order.id,
      razorpayOrderId,
      razorpayPaymentId,
    });

    if (result.error || !result.order) {
      return NextResponse.json(
        { success: false, error: result.error || "Unable to mark order paid" },
        { status: result.statusCode ?? 400 }
      );
    }

    return NextResponse.json({ success: true, order: result.order });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to verify payment";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
