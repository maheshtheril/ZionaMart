import { NextResponse } from "next/server";
import { getStaffCookieOptions, STAFF_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(STAFF_COOKIE_NAME, "", getStaffCookieOptions(0));
  return res;
}
