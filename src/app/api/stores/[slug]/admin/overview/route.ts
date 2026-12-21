import { NextRequest, NextResponse } from "next/server";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import { getAdminOverview } from "@/lib/admin-repository";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const data = await getAdminOverview(context.params.slug);
    return NextResponse.json({ success: true, ...data });
  } catch (err) {
    return adminErrorResponse(err, "Failed to load admin overview");
  }
}
