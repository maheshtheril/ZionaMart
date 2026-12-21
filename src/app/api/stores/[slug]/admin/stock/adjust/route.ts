import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import { adjustVariantStock } from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

const AdjustStockSchema = z.object({
  variantId: z.string().trim().min(1),
  mode: z.enum(["DELTA", "SET"]),
  value: z.number().int().min(-100000).max(100000),
  type: z.enum(["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "WASTAGE_OUT"]),
  notes: z.string().trim().max(240).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = AdjustStockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid stock adjustment",
        },
        { status: 400 }
      );
    }

    const result = await adjustVariantStock(context.params.slug, parsed.data);
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return adminErrorResponse(err, "Failed to adjust stock");
  }
}
