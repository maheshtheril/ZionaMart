import { NextRequest, NextResponse } from "next/server";
import { getStoreCatalog } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: { slug: string } }
) {
  const catalog = await getStoreCatalog(context.params.slug);
  if (!catalog) {
    return NextResponse.json(
      { success: false, error: "Store not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    ...catalog,
  });
}
