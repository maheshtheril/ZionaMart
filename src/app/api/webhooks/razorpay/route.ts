import { NextRequest, NextResponse } from "next/server";
import {
  getRazorpayWebhookSecret,
  toPaise,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";
import {
  getOrderById,
  getOrderByRazorpayOrderId,
  markRazorpayPaymentFailed,
  markRazorpayPaymentPaid,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        currency?: string;
        status?: string;
        error_description?: string | null;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        amount_paid?: number;
        currency?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

export async function POST(req: NextRequest) {
  const webhookSecret = getRazorpayWebhookSecret();
  if (!webhookSecret) {
    return NextResponse.json(
      { success: false, error: "Razorpay webhook secret is not configured" },
      { status: 503 }
    );
  }

  const signature = req.headers.get("x-razorpay-signature")?.trim() ?? "";
  const rawBody = await req.text();

  if (
    !verifyRazorpayWebhookSignature({
      rawBody,
      signature,
      webhookSecret,
    })
  ) {
    return NextResponse.json(
      { success: false, error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  let data: RazorpayWebhookPayload;
  try {
    data = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const event = data.event ?? "";
  const paymentEntity = data.payload?.payment?.entity;
  const orderEntity = data.payload?.order?.entity;

  const razorpayOrderId =
    paymentEntity?.order_id?.trim() || orderEntity?.id?.trim() || "";
  const razorpayPaymentId = paymentEntity?.id?.trim() || "";
  const noteOrderId =
    paymentEntity?.notes?.orderId?.trim() ||
    orderEntity?.notes?.orderId?.trim() ||
    "";

  const order = razorpayOrderId
    ? await getOrderByRazorpayOrderId(razorpayOrderId)
    : noteOrderId
    ? await getOrderById(noteOrderId)
    : null;

  if (!order) {
    // Acknowledge unknown orders with 200 so Razorpay does not infinitely retry unrelated webhooks
    return NextResponse.json({ success: true, ignored: true });
  }

  if (event === "payment.captured" || event === "order.paid") {
    const paidAmount = paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount;
    const currency = paymentEntity?.currency ?? orderEntity?.currency ?? "INR";

    if (
      typeof paidAmount !== "number" ||
      paidAmount !== toPaise(order.grandTotal) ||
      currency !== "INR"
    ) {
      return NextResponse.json(
        { success: false, error: "Webhook payment amount mismatch" },
        { status: 400 }
      );
    }

    const res = await markRazorpayPaymentPaid({
      orderId: order.id,
      razorpayOrderId: razorpayOrderId || order.razorpayOrderId || "",
      razorpayPaymentId: razorpayPaymentId || order.razorpayPaymentId || "webhook_paid",
    });

    if (res.error) {
      return NextResponse.json(
        { success: false, error: res.error },
        { status: res.statusCode ?? 409 }
      );
    }

    return NextResponse.json({ success: true, orderId: order.id });
  }

  if (event === "payment.failed") {
    const reason =
      paymentEntity?.error_description ||
      "Payment failed on Razorpay";
    await markRazorpayPaymentFailed({
      orderId: order.id,
      razorpayOrderId: razorpayOrderId || undefined,
      reason,
    });
    return NextResponse.json({ success: true, orderId: order.id });
  }

  return NextResponse.json({ success: true, ignored: true });
}
