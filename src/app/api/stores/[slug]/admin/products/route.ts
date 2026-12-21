import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import { listAdminProducts, upsertAdminProduct } from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

const VariantInputSchema = z.object({
  id: z.string().trim().optional(),
  label: z.string().trim().min(1, "Variant label is required").max(60),
  quantityMultiplier: z.number().positive().max(1000),
  costPrice: z.number().min(0).max(100000),
  mrp: z.number().positive().max(100000),
  sellingPrice: z.number().positive().max(100000),
  stockCount: z.number().int().min(0).max(1000000),
  lowStockThreshold: z.number().int().min(0).max(10000).optional(),
});

const UpsertProductSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(2, "Product name is required").max(120),
  brand: z.string().trim().min(1, "Brand is required").max(80),
  category: z.string().trim().min(2).max(80),
  subCategory: z.string().trim().max(80).optional(),
  barcode: z.string().trim().max(40).optional(),
  hsnCode: z.string().trim().max(16).default("0000"),
  baseUnit: z.enum(["KG", "PCS", "LTR", "PKT"]),
  gstRate: z.number().min(0).max(28),
  isFeatured: z.boolean().optional(),
  isOrganic: z.boolean().optional(),
  isLooseItem: z.boolean().optional(),
  isActive: z.boolean().optional(),
  emoji: z.string().trim().max(8).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  variants: z.array(VariantInputSchema).min(1).max(12),
});

export async function GET(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const stockParam = sp.get("stockFilter");
    const result = await listAdminProducts({
      slug: context.params.slug,
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      status:
        statusParam === "active" || statusParam === "archived"
          ? statusParam
          : "all",
      stockFilter:
        stockParam === "low" || stockParam === "out" ? stockParam : "all",
      page: Number(sp.get("page") ?? "1") || 1,
      pageSize: Number(sp.get("pageSize") ?? "40") || 40,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return adminErrorResponse(err, "Failed to load inventory products");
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
    const parsed = UpsertProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid product data",
        },
        { status: 400 }
      );
    }

    const product = await upsertAdminProduct(context.params.slug, parsed.data);
    return NextResponse.json({ success: true, product });
  } catch (err) {
    return adminErrorResponse(err, "Failed to save product");
  }
}
