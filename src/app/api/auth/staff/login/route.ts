import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createStaffSessionToken,
  getAuthSecret,
  getStaffCookieOptions,
  STAFF_COOKIE_NAME,
  verifyShopPasscode,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getTenantBySlug } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

const LoginSchema = z.object({
  tenantSlug: z.string().trim().min(1),
  passcode: z.string().min(1, "Passcode is required"),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`staff-login:${ip}`, 10, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many login attempts. Retry in ${limit.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid login request" },
        { status: 400 }
      );
    }

    const tenant = await getTenantBySlug(parsed.data.tenantSlug);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404 }
      );
    }

    const secret = getAuthSecret();
    if (!secret) {
      return NextResponse.json(
        {
          success: false,
          error: "Server authentication secret (AUTH_SECRET) is not configured",
        },
        { status: 503 }
      );
    }

    const check = verifyShopPasscode(tenant.slug, parsed.data.passcode);
    if (check.misconfigured) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Shop staff passcode (SHOP_ADMIN_PASSWORD) is not configured on the server",
        },
        { status: 503 }
      );
    }

    if (!check.ok) {
      return NextResponse.json(
        { success: false, error: "Invalid shopkeeper passcode" },
        { status: 401 }
      );
    }

    const token = createStaffSessionToken(tenant.slug, secret);
    const res = NextResponse.json({ success: true });
    res.cookies.set(STAFF_COOKIE_NAME, token, getStaffCookieOptions());
    return res;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request payload" },
      { status: 400 }
    );
  }
}
