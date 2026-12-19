"use client";

import { OnlineOrder } from "./types";

export interface RazorpayCheckoutConfig {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailedResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    confirm_close?: boolean;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (resp: RazorpayFailedResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let scriptLoadPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => {
        scriptLoadPromise = null;
        resolve(false);
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

export async function openRazorpayCheckout(params: {
  razorpay: RazorpayCheckoutConfig;
  order: OnlineOrder;
  businessName: string;
  accentColor: string;
  accessToken?: string;
  onVerified: (updatedOrder: OnlineOrder) => void;
  onDismissOrPending: (errorMsg?: string) => void;
}): Promise<void> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    params.onDismissOrPending(
      "Could not load Razorpay Checkout. You can complete payment from your order page."
    );
    return;
  }

  let handled = false;
  let failureMessage: string | undefined;

  const rzp = new window.Razorpay({
    key: params.razorpay.keyId,
    amount: params.razorpay.amount,
    currency: params.razorpay.currency,
    name: params.businessName,
    description: `Order ${params.order.orderNumber}`,
    order_id: params.razorpay.orderId,
    prefill: {
      name: params.order.customer.recipientName,
      contact: params.order.customer.phone,
    },
    notes: {
      orderId: params.order.id,
      orderNumber: params.order.orderNumber,
    },
    theme: {
      color: params.accentColor,
    },
    handler: async (response) => {
      handled = true;
      try {
        const res = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: params.order.id,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            token: params.accessToken,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.order) {
          params.onVerified(data.order);
        } else {
          params.onDismissOrPending(
            data.error ||
              "Payment received, awaiting confirmation. Refresh your order page in a moment."
          );
        }
      } catch {
        params.onDismissOrPending(
          "Network error verifying payment. Check your order status in a moment."
        );
      }
    },
    modal: {
      confirm_close: true,
      ondismiss: () => {
        if (!handled) {
          params.onDismissOrPending(failureMessage);
        }
      },
    },
  });

  rzp.on("payment.failed", (resp) => {
    failureMessage =
      resp?.error?.description ||
      "Payment was not completed. You can retry anytime from your order page.";
  });

  rzp.open();
}
