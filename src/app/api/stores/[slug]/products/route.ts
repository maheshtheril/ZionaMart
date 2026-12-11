import { NextRequest, NextResponse } from "next/server";
import { getStoreCatalogPage } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const sp = req.nextUrl.searchParams;
  const tenantId = sp.get("tenantId") ?? undefined;
  const category = sp.get("category") ?? undefined;
  const q = sp.get("q") ?? undefined;
  const onlyOrganic = sp.get("organic") === "1";
  const onlyDeals = sp.get("deals") === "1";
  const page = Number(sp.get("page") ?? "1") || 1;
  const pageSize = Number(sp.get("pageSize") ?? "40") || 40;

  const result = await getStoreCatalogPage({
    slug: context.params.slug,
    tenantId,
    category,
    q,
    onlyOrganic,
    onlyDeals,
    page,
    pageSize,
  });

  if (!result) {
    return NextResponse.json(
      { success: false, error: "Store not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      products: result.products,
      totalCount: result.totalCount,
      page: result.page,
      pageSize: result.pageSize,
      hasMore: result.hasMore,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
