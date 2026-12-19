import crypto from "crypto";
import { timingSafeEqualStr } from "./auth";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

export interface RazorpayOrderResponse {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string | null;
  status: "created" | "attempted" | "paid";
  notes?: Record<string, string>;
  created_at: number;
}

export interface RazorpayPaymentResponse {
  id: string;
  entity: "payment";
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  order_id: string | null;
  method: string;
  captured: boolean;
  error_code?: string | null;
  error_description?: string | null;
}

export function getRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
} | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayCredentials() !== null;
}

export function getRazorpayKeyId(): string | null {
  return getRazorpayCredentials()?.keyId ?? null;
}

export function getRazorpayWebhookSecret(): string | null {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  return secret || null;
}

/**
 * Converts an INR amount (e.g. 249.50) to integer paise (24950).
 */
export function toPaise(amountInInr: number): number {
  const paise = Math.round(amountInInr * 100);
  if (!Number.isFinite(paise) || paise <= 0) {
    throw new Error("Payment amount must be greater than zero");
  }
  return paise;
}

function getBasicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export async function createRazorpayOrder(params: {
  amountInInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new Error("Razorpay API credentials are not configured");
  }

  const amountPaise = toPaise(params.amountInInr);
  const res = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: "POST",
    headers: {
      Authorization: getBasicAuthHeader(creds.keyId, creds.keySecret),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: params.receipt.slice(0, 40),
      notes: params.notes ?? {},
    }),
    signal: AbortSignal.timeout(15000),
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.id) {
    const reason =
      payload?.error?.description ||
      payload?.error?.code ||
      `Razorpay HTTP ${res.status}`;
    throw new Error(`Unable to create Razorpay order: ${reason}`);
  }

  return payload as RazorpayOrderResponse;
}

export async function fetchRazorpayPayment(
  razorpayPaymentId: string
): Promise<RazorpayPaymentResponse> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new Error("Razorpay API credentials are not configured");
  }

  const res = await fetch(
    `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(razorpayPaymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: getBasicAuthHeader(creds.keyId, creds.keySecret),
      },
      signal: AbortSignal.timeout(15000),
    }
  );

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.id) {
    const reason =
      payload?.error?.description ||
      payload?.error?.code ||
      `Razorpay HTTP ${res.status}`;
    throw new Error(`Unable to fetch Razorpay payment: ${reason}`);
  }

  return payload as RazorpayPaymentResponse;
}

/**
 * Verifies Razorpay Checkout's HMAC-SHA256 payment signature:
 * HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret?.trim() || getRazorpayCredentials()?.keySecret;
  if (
    !secret ||
    !params.razorpayOrderId ||
    !params.razorpayPaymentId ||
    !params.razorpaySignature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");

  return timingSafeEqualStr(params.razorpaySignature.trim(), expected);
}

/**
 * Verifies Razorpay Webhook's X-Razorpay-Signature header against the raw request body.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret?.trim() || getRazorpayWebhookSecret();
  if (!secret || !params.rawBody || !params.signature) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(params.rawBody)
    .digest("hex");

  return timingSafeEqualStr(params.signature.trim(), expected);
}
