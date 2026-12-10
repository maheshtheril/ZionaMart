import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createOnlineOrder,
  listOrdersForTenant,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const CreateOrderSchema = z.object({
  slotId: z.string().min(1),
  paymentMethod: z.enum(["UPI", "COD", "KHATA"]),
  notes: z.string().max(300).optional(),
  customer: z.object({
    label: z.enum(["Home", "Office", "Other"]),
    recipientName: z.string().min(2, "Recipient name is required"),
    phone: z.string().min(10, "Valid 10-digit phone number is required"),
    flatAndBuilding: z.string().min(2, "Flat / House number is required"),
    streetArea: z.string().min(2, "Street / Area is required"),
    landmark: z.string().optional(),
    pincode: z.string().regex(/^\d{6}$/, "Valid 6-digit pincode is required"),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export async function GET(
  _req: NextRequest,
  context: { params: { slug: string } }
) {
  const orders = await listOrdersForTenant(context.params.slug);
  return NextResponse.json({ success: true, orders });
}

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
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
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, order: result.order },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request payload" },
      { status: 400 }
    );
  }
}
