import crypto from "crypto";
import { cookies } from "next/headers";

export const STAFF_COOKIE_NAME = "zm_staff_session";
export const CUSTOMER_COOKIE_NAME = "zm_customer_orders";

const STAFF_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const CUSTOMER_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const MAX_CUSTOMER_ORDERS = 40;

const globalForAuth = globalThis as unknown as {
  zmDevAuthSecret?: string;
};

export interface StaffSession {
  role: "staff";
  tenantSlug: string;
  exp: number;
}

interface CustomerOrdersPayload {
  orderIds: string[];
  exp: number;
}

/**
 * Returns the HMAC signing secret from environment variables.
 * In non-production environments, falls back to an ephemeral per-process secret.
 * In production, fails closed (returns null) if AUTH_SECRET is missing or too short.
 */
export function getAuthSecret(): string | null {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.NODE_ENV !== "production") {
    if (!globalForAuth.zmDevAuthSecret) {
      globalForAuth.zmDevAuthSecret = crypto.randomBytes(32).toString("hex");
    }
    return globalForAuth.zmDevAuthSecret;
  }

  return null;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}

function hmacSign(data: string, secret: string): string {
  return toBase64Url(crypto.createHmac("sha256", secret).update(data).digest());
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signPayload(payload: object, secret: string): string {
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = hmacSign(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifySignedPayload<T>(token: string, secret: string): T | null {
  if (!token || !secret) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = hmacSign(encoded, secret);

  if (!timingSafeEqualStr(sig, expectedSig)) {
    return null;
  }

  try {
    return JSON.parse(fromBase64Url(encoded).toString("utf-8")) as T;
  } catch {
    return null;
  }
}

export function getExpectedAdminPasscode(tenantSlug: string): string | null {
  const envSlug = tenantSlug.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const scoped = process.env[`SHOP_ADMIN_PASSWORD_${envSlug}`]?.trim();
  if (scoped) return scoped;

  const shared = process.env.SHOP_ADMIN_PASSWORD?.trim();
  if (shared) return shared;

  return null;
}

export function verifyShopPasscode(
  tenantSlug: string,
  passcode: string
): { ok: boolean; misconfigured?: boolean } {
  const expected = getExpectedAdminPasscode(tenantSlug);
  if (!expected) {
    return { ok: false, misconfigured: true };
  }
  if (!passcode) {
    return { ok: false };
  }
  return { ok: timingSafeEqualStr(passcode, expected) };
}

export function createStaffSessionToken(
  tenantSlug: string,
  secret: string
): string {
  const payload: StaffSession = {
    role: "staff",
    tenantSlug,
    exp: Date.now() + STAFF_TTL_MS,
  };
  return signPayload(payload, secret);
}

export function verifyStaffSessionToken(
  token: string,
  secret: string,
  requiredTenantSlug?: string
): StaffSession | null {
  const parsed = verifySignedPayload<StaffSession>(token, secret);
  if (!parsed || parsed.role !== "staff") return null;
  if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) return null;
  if (requiredTenantSlug && parsed.tenantSlug !== requiredTenantSlug) {
    return null;
  }
  return parsed;
}

export function getStaffSession(requiredTenantSlug?: string): StaffSession | null {
  const secret = getAuthSecret();
  if (!secret) return null;

  try {
    const token = cookies().get(STAFF_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifyStaffSessionToken(token, secret, requiredTenantSlug);
  } catch {
    return null;
  }
}

export function getStaffCookieOptions(maxAgeSec = STAFF_TTL_MS / 1000) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSec,
  };
}

export function getCustomerOrderIdsFromToken(
  token: string,
  secret: string
): string[] {
  const parsed = verifySignedPayload<CustomerOrdersPayload>(token, secret);
  if (!parsed || !Array.isArray(parsed.orderIds)) return [];
  if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) return [];
  return parsed.orderIds.filter((id): id is string => typeof id === "string");
}

export function getCustomerOrderIds(): string[] {
  const secret = getAuthSecret();
  if (!secret) return [];

  try {
    const token = cookies().get(CUSTOMER_COOKIE_NAME)?.value;
    if (!token) return [];
    return getCustomerOrderIdsFromToken(token, secret);
  } catch {
    return [];
  }
}

export function buildCustomerOrdersCookieValue(
  existingOrderIds: string[],
  newOrderId: string,
  secret: string
): string {
  const merged = [
    newOrderId,
    ...existingOrderIds.filter((id) => id !== newOrderId),
  ].slice(0, MAX_CUSTOMER_ORDERS);

  const payload: CustomerOrdersPayload = {
    orderIds: merged,
    exp: Date.now() + CUSTOMER_TTL_SEC * 1000,
  };
  return signPayload(payload, secret);
}

export function getCustomerCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CUSTOMER_TTL_SEC,
  };
}

export function createOrderAccessToken(
  orderId: string,
  secret: string
): string {
  return hmacSign(`order:${orderId}`, secret);
}

export function verifyOrderAccessToken(
  orderId: string,
  token: string,
  secret: string
): boolean {
  if (!orderId || !token || !secret) return false;
  const expected = createOrderAccessToken(orderId, secret);
  return timingSafeEqualStr(token, expected);
}

export function canAccessOrder(params: {
  orderId: string;
  tenantSlug: string;
  queryToken?: string | null;
}): boolean {
  if (getStaffSession(params.tenantSlug)) {
    return true;
  }

  const customerOrderIds = getCustomerOrderIds();
  if (customerOrderIds.includes(params.orderId)) {
    return true;
  }

  if (params.queryToken) {
    const secret = getAuthSecret();
    if (secret && verifyOrderAccessToken(params.orderId, params.queryToken, secret)) {
      return true;
    }
  }

  return false;
}

export function isZionaPosSyncConfigured(): boolean {
  const secret = process.env.ZIONAPOS_SYNC_SECRET?.trim();
  return Boolean(secret && secret.length >= 16);
}

/**
 * Verifies incoming ZionaPOS machine-to-machine sync requests.
 * Fails closed if ZIONAPOS_SYNC_SECRET is missing or shorter than 16 chars.
 */
export function verifyZionaPosSyncToken(authHeaderOrSecret?: string | null): {
  ok: boolean;
  misconfigured?: boolean;
} {
  const expected = process.env.ZIONAPOS_SYNC_SECRET?.trim();
  if (!expected || expected.length < 16) {
    return { ok: false, misconfigured: true };
  }
  if (!authHeaderOrSecret) {
    return { ok: false };
  }
  const raw = authHeaderOrSecret.trim();
  const token = raw.toLowerCase().startsWith("bearer ")
    ? raw.slice(7).trim()
    : raw;
  if (!token) {
    return { ok: false };
  }
  return { ok: timingSafeEqualStr(token, expected) };
}
