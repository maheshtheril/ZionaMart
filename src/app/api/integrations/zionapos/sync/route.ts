import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse } from "@/lib/admin-auth";
import { syncZionaPosCatalog } from "@/lib/admin-repository";
import { verifyZionaPosSyncToken } from "@/lib/auth";
import { listOrdersForTenant } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const SyncPayloadSchema = z.object({
  slug: z.string().trim().min(1).default("everything2u"),
  products: z
    .array(
      z.object({
        zionaPosProductId: z.string().trim().min(1),
        name: z.string().trim().min(2).max(120),
        brand: z.string().trim().min(1).max(80),
        category: z.string().trim().min(2).max(80),
        barcode: z.string().trim().max(40).optional(),
        hsnCode: z.string().trim().max(16).optional(),
        baseUnit: z.enum(["KG", "PCS", "LTR", "PKT"]).optional(),
        gstRate: z.number().min(0).max(28).optional(),
        isActive: z.boolean().optional(),
        isOrganic: z.boolean().optional(),
        isFeatured: z.boolean().optional(),
        imageUrl: z.string().trim().max(500).optional(),
        variants: z
          .array(
            z.object({
              label: z.string().trim().min(1).max(60),
              quantityMultiplier: z.number().positive().max(1000).optional(),
              costPrice: z.number().min(0).max(100000).optional(),
              mrp: z.number().positive().max(100000),
              sellingPrice: z.number().positive().max(100000),
              stockCount: z.number().int().min(0).max(1000000),
              lowStockThreshold: z.number().int().min(0).max(10000).optional(),
            })
          )
          .min(1),
      })
    )
    .min(1)
    .max(200),
});

function authorizePosRequest(req: NextRequest): NextResponse | null {
  const headerToken =
    req.headers.get("authorization") ?? req.headers.get("x-zionapos-secret");
  const check = verifyZionaPosSyncToken(headerToken);
  if (check.misconfigured) {
    return NextResponse.json(
      {
        success: false,
        error: "ZIONAPOS_SYNC_SECRET is not configured on the server",
      },
      { status: 503 }
    );
  }
  if (!check.ok) {
    return NextResponse.json(
      { success: false, error: "Invalid ZionaPOS sync token" },
      { status: 401 }
    );
  }
  return null;
}

/**
 * Pull recent online orders into ZionaPOS.
 */
export async function GET(req: NextRequest) {
  const unauth = authorizePosRequest(req);
  if (unauth) return unauth;

  try {
    const slug = req.nextUrl.searchParams.get("slug")?.trim() || "everything2u";
    const orders = await listOrdersForTenant(slug);
    return NextResponse.json({ success: true, slug, orders });
  } catch (err) {
    return adminErrorResponse(err, "Failed to pull ZionaMart orders");
  }
}

/**
 * Push catalog / stock updates from ZionaPOS into ZionaMart.
 */
export async function POST(req: NextRequest) {
  const unauth = authorizePosRequest(req);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = SyncPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid ZionaPOS sync payload",
        },
        { status: 400 }
      );
    }

    const res = await syncZionaPosCatalog(
      parsed.data.slug,
      parsed.data.products
    );
    return NextResponse.json({ success: true, ...res });
  } catch (err) {
    return adminErrorResponse(err, "Failed to sync ZionaPOS catalog");
  }
}
