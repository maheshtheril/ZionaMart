import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  buildCustomerOrdersCookieValue,
  CUSTOMER_COOKIE_NAME,
  getAuthSecret,
  getCustomerCookieOptions,
  getCustomerOrderIds,
  getStaffSession,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  attachRazorpayOrderId,
  createOnlineOrder,
  listOrdersForTenant,
  updateOrderStatus,
} from "@/lib/store-repository";
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isRazorpayConfigured,
} from "@/lib/razorpay";

export const dynamic = "force-dynamic";

const CreateOrderSchema = z.object({
  slotId: z.string().trim().min(1),
  paymentMethod: z.enum(["UPI", "COD", "KHATA"]),
  notes: z.string().trim().max(300).optional(),
  customer: z.object({
    label: z.enum(["Home", "Office", "Other"]),
    recipientName: z.string().trim().min(2, "Recipient name is required").max(80),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s\-()]/g, ""))
      .refine((v) => /^\+?\d{10,13}$/.test(v), {
        message: "Valid 10-digit phone number is required",
      }),
    flatAndBuilding: z
      .string()
      .trim()
      .min(2, "Flat / House number is required")
      .max(160),
    streetArea: z.string().trim().min(2, "Street / Area is required").max(160),
    landmark: z.string().trim().max(120).optional(),
    pincode: z.string().trim().regex(/^\d{6}$/, "Valid 6-digit pincode is required"),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        variantId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .min(1, "Cart cannot be empty")
    .max(100, "Too many line items in one order"),
});

export async function GET(
  _req: NextRequest,
  context: { params: { slug: string } }
) {
  const staff = getStaffSession(context.params.slug);
  if (!staff) {
    return NextResponse.json(
      { success: false, error: "Staff authentication required" },
      { status: 401 }
    );
  }

  const orders = await listOrdersForTenant(context.params.slug);
  return NextResponse.json({ success: true, orders });
}

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`create-order:${ip}`, 15, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many order attempts. Please retry in ${limit.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  const secret = getAuthSecret();
  if (!secret) {
    return NextResponse.json(
      {
        success: false,
        error: "Server authentication secret (AUTH_SECRET) is not configured",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = CreateOrderSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid order data";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const result = await createOnlineOrder({
      tenantSlug: context.params.slug,
      ...parsed.data,
    });

    if (result.error || !result.order) {
      return NextResponse.json(
        { success: false, error: result.error || "Unable to place order" },
        { status: result.statusCode ?? 400 }
      );
    }

    const existingIds = getCustomerOrderIds();
    let finalOrder = result.order;
    let razorpayPayload:
      | {
          keyId: string;
          orderId: string;
          amount: number;
          currency: string;
        }
      | undefined;

    if (finalOrder.paymentMethod === "UPI" && isRazorpayConfigured()) {
      const keyId = getRazorpayKeyId();
      try {
        const rzpOrder = await createRazorpayOrder({
          amountInInr: finalOrder.grandTotal,
          receipt: finalOrder.orderNumber,
          notes: {
            orderId: finalOrder.id,
            orderNumber: finalOrder.orderNumber,
            tenantSlug: finalOrder.tenantSlug,
          },
        });
        const attached = await attachRazorpayOrderId(finalOrder.id, rzpOrder.id);
        if (attached) {
          finalOrder = attached;
        }
        if (keyId) {
          razorpayPayload = {
            keyId,
            orderId: rzpOrder.id,
            amount: rzpOrder.amount,
            currency: rzpOrder.currency,
          };
        }
      } catch (rzpErr) {
        // Restore inventory cleanly if payment gateway initialization fails
        await updateOrderStatus(finalOrder.id, "CANCELLED").catch(() => null);
        const msg =
          rzpErr instanceof Error
            ? rzpErr.message
            : "Could not initialize Razorpay checkout. Please retry.";
        return NextResponse.json({ success: false, error: msg }, { status: 502 });
      }
    }

    const cookieVal = buildCustomerOrdersCookieValue(
      existingIds,
      finalOrder.id,
      secret
    );

    const res = NextResponse.json(
      {
        success: true,
        order: finalOrder,
        ...(razorpayPayload ? { razorpay: razorpayPayload } : {}),
      },
      { status: 201 }
    );
    res.cookies.set(CUSTOMER_COOKIE_NAME, cookieVal, getCustomerCookieOptions());
    return res;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request payload" },
      { status: 400 }
    );
  }
}
