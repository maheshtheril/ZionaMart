import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import {
  createPurchaseInvoice,
  listPurchases,
  listSuppliers,
} from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

const CreatePurchaseSchema = z.object({
  supplierName: z.string().trim().min(2, "Supplier name is required").max(120),
  supplierPhone: z.string().trim().max(20).optional(),
  supplierGstin: z.string().trim().max(20).optional(),
  invoiceNumber: z.string().trim().min(1, "Invoice number is required").max(60),
  invoiceDate: z.string().trim().optional(),
  paymentStatus: z.enum(["PAID", "CREDIT", "PARTIAL"]),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(100000),
        costPrice: z.number().min(0).max(100000),
        gstRate: z.number().min(0).max(28),
        newMrp: z.number().positive().max(100000).optional(),
        newSellingPrice: z.number().positive().max(100000).optional(),
      })
    )
    .min(1, "Add at least one item to the purchase bill")
    .max(100),
});

export async function GET(
  _req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const [purchases, suppliers] = await Promise.all([
      listPurchases(context.params.slug, 50),
      listSuppliers(context.params.slug),
    ]);
    return NextResponse.json({ success: true, purchases, suppliers });
  } catch (err) {
    return adminErrorResponse(err, "Failed to load purchase history");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = CreatePurchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid purchase invoice",
        },
        { status: 400 }
      );
    }

    const purchase = await createPurchaseInvoice(
      context.params.slug,
      parsed.data
    );
    return NextResponse.json({ success: true, purchase }, { status: 201 });
  } catch (err) {
    return adminErrorResponse(err, "Failed to save purchase invoice");
  }
}
