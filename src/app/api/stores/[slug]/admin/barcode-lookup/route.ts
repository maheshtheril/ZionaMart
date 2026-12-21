import { NextRequest, NextResponse } from "next/server";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import {
  BarcodeLookupResult,
  fetchOpenFactsByBarcode,
} from "@/lib/barcode-lookup";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  const code = req.nextUrl.searchParams.get("code")?.trim() ?? "";
  if (code.length < 4) {
    return NextResponse.json(
      { success: false, error: "Enter a valid barcode (at least 4 characters)" },
      { status: 400 }
    );
  }

  try {
    const tenant = await prisma.storeTenant.findUnique({
      where: { slug: context.params.slug },
      select: { id: true },
    });
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    // 1. Check our own DB first (including archived OpenFoodFacts items!)
    const localMatch = await prisma.groceryProduct.findFirst({
      where: { tenantId: tenant.id, barcode: code },
      include: { variants: { orderBy: { sortOrder: "asc" }, take: 1 } },
    });

    if (localMatch) {
      const firstVariant = localMatch.variants[0];
      const result: BarcodeLookupResult = {
        found: true,
        source: "local_catalog",
        barcode: code,
        name: localMatch.name,
        brand: localMatch.brand,
        category: localMatch.category,
        variantLabel: firstVariant?.label ?? "1 Pack",
        quantityMultiplier: firstVariant?.quantityMultiplier ?? 1,
        baseUnit: localMatch.baseUnit as BarcodeLookupResult["baseUnit"],
        imageUrl: localMatch.imageUrl ?? undefined,
        isOrganic: localMatch.isOrganic,
      };
      return NextResponse.json({ success: true, result });
    }

    // 2. Fallback to live OpenFoodFacts / OpenBeautyFacts lookup
    const external = await fetchOpenFactsByBarcode(code);
    if (external) {
      return NextResponse.json({ success: true, result: external });
    }

    return NextResponse.json({
      success: true,
      result: { found: false, barcode: code } satisfies BarcodeLookupResult,
    });
  } catch (err) {
    return adminErrorResponse(err, "Barcode lookup failed");
  }
}
