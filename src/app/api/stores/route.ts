import { NextResponse } from "next/server";
import { listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    success: true,
    stores: await listTenants(),
  });
}
