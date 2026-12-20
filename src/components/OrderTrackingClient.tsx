"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { SiteFooter } from "./SiteFooter";
import { OnlineOrder, OrderStatus, StoreTenant } from "@/lib/types";
import { useCart } from "./CartContext";

interface OrderTrackingClientProps {
  tenant: StoreTenant;
  initialOrder: OnlineOrder;
  accessToken?: string;
  razorpayEnabled?: boolean;
}

const STEPS: { key: OrderStatus; label: string; sub: string }[] = [
  { key: "PLACED", label: "Order Placed", sub: "Sent to shop desk" },
  { key: "PACKING", label: "Packing Items", sub: "Staff picking fresh stock" },
  {
    key: "OUT_FOR_DELIVERY",
    label: "Out for Delivery",
    sub: "Rider on the way",
  },
  { key: "DELIVERED", label: "Delivered", sub: "Completed" },
];

export function OrderTrackingClient({
  tenant,
  initialOrder,
  accessToken,
  razorpayEnabled = false,
}: OrderTrackingClientProps) {
  const [order, setOrder] = useState<OnlineOrder>(initialOrder);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);
  const router = useRouter();
  const { replaceCart, setCartOpen } = useCart();

  const handlePayWithRazorpay = async () => {
    setPayBusy(true);
    setPayMessage(null);
    try {
      const qs = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
      const res = await fetch(`/api/orders/${order.id}/razorpay${qs}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.razorpay) {
        setPayMessage(data.error || "Unable to open Razorpay Checkout.");
        setPayBusy(false);
        return;
      }

      await openRazorpayCheckout({
        razorpay: data.razorpay,
        order,
        businessName: tenant.businessName,
        accentColor: tenant.accentColor,
        accessToken,
        onVerified: (updatedOrder) => {
          setOrder(updatedOrder);
          setPayMessage(null);
          setPayBusy(false);
        },
        onDismissOrPending: (msg) => {
          if (msg) setPayMessage(msg);
          setPayBusy(false);
          fetchLatest();
        },
      });
    } catch {
      setPayMessage("Network error initializing Razorpay payment.");
      setPayBusy(false);
    }
  };

  const fetchLatest = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const qs = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
      const res = await fetch(`/api/orders/${order.id}${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setRefreshError("Could not refresh order status right now.");
        return;
      }
      const data = await res.json();
      if (data.success && data.order) {
        setOrder(data.order);
      }
    } catch {
      setRefreshError("Network error while refreshing order status.");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") return;
    const timer = setInterval(fetchLatest, 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id, order.status]);

  const activeIdx = STEPS.findIndex((s) => s.key === order.status);

  const whatsappSummary = encodeURIComponent(
    `Hello ${tenant.businessName},\nI placed order *${order.orderNumber}* (₹${order.grandTotal}).\nSlot: ${order.deliverySlotLabel}\nItems:\n` +
      order.items
        .map((i) => `- ${i.name} (${i.variantLabel}) x ${i.quantity} = ₹${i.lineTotal}`)
        .join("\n")
  );

  const handleReorder = () => {
    replaceCart(
      tenant.slug,
      order.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        name: item.name,
        brand: item.brand,
        category: "Reorder",
        variantLabel: item.variantLabel,
        emoji: item.emoji,
        bgTint: "#f1f5f9",
        mrp: item.mrp,
        sellingPrice: item.unitPrice,
        quantity: item.quantity,
      }))
    );
    setCartOpen(true);
    router.push(`/${tenant.slug}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Link
            href={`/${tenant.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue Shopping
          </Link>
          <Link
            href={`/${tenant.slug}/orders`}
            className="text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            View All My Orders
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6">
        {refreshError && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
            {refreshError}
          </div>
        )}
        {/* Confirmation Banner */}
        <div
          className="rounded-3xl p-6 text-white shadow-lg"
          style={{
            background: `linear-gradient(135deg, ${tenant.accentColor}, ${tenant.accentDarkColor})`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <CheckCircle2 className="h-3.5 w-3.5 text-lime-200" />
                Order Confirmed • {order.orderNumber}
              </span>
              <h1 className="mt-2.5 text-2xl font-extrabold">
                {order.status === "DELIVERED"
                  ? "Order Delivered!"
                  : order.status === "OUT_FOR_DELIVERY"
                  ? "Your groceries are on the way!"
                  : order.status === "PACKING"
                  ? "Shop staff are packing your basket"
                  : `Received by ${tenant.businessName}`}
              </h1>
              <p className="mt-1 text-xs text-white/85">
                Slot: <strong>{order.deliverySlotLabel}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={fetchLatest}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh Status
            </button>
          </div>
        </div>

        {/* Status Stepper */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-extrabold text-slate-900">
            Live Order Progress
          </h2>
          {order.status === "CANCELLED" ? (
            <div className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">
              This order was cancelled.
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              {STEPS.map((step, idx) => {
                const done = activeIdx >= idx;
                const current = activeIdx === idx;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-3 transition-all ${
                      current
                        ? "border-lime-600 bg-lime-50/70"
                        : done
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-slate-100 bg-slate-50 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                          done
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {idx === 1 && <PackageCheck className="h-4 w-4 text-slate-500" />}
                      {idx === 2 && <Truck className="h-4 w-4 text-slate-500" />}
                    </div>
                    <p className="mt-2 text-xs font-extrabold text-slate-900">
                      {step.label}
                    </p>
                    <p className="text-[11px] text-slate-500">{step.sub}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-6 grid gap-6 md:grid-cols-5">
          {/* Payment Card (Razorpay Verified / Pending / Legacy UPI QR Fallback) */}
          <div className="space-y-4 md:col-span-2">
            {order.paymentMethod === "UPI" &&
              order.paymentStatus === "PAID" && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <BadgeCheck className="h-5 w-5 shrink-0" />
                    <h3 className="text-sm font-extrabold">
                      Payment Verified
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-emerald-900">
                    ₹{order.grandTotal} paid online
                    {order.razorpayPaymentId
                      ? ` • Ref: ${order.razorpayPaymentId}`
                      : ""}
                  </p>
                  {order.paidAt && (
                    <p className="mt-0.5 text-[11px] text-emerald-700">
                      Confirmed on {new Date(order.paidAt).toLocaleString("en-IN")}
                    </p>
                  )}
                </div>
              )}

            {order.paymentMethod === "UPI" &&
              order.paymentStatus !== "PAID" &&
              order.status !== "CANCELLED" &&
              (razorpayEnabled || Boolean(order.razorpayOrderId)) && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                      <CreditCard
                        className="h-4 w-4"
                        style={{ color: tenant.accentColor }}
                      />
                      Complete Online Payment
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        order.paymentStatus === "FAILED"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {order.paymentStatus === "FAILED" ? "FAILED" : "PAYMENT DUE"}
                    </span>
                  </div>

                  <p className="mt-2 text-2xl font-extrabold text-slate-900">
                    ₹{order.grandTotal}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Pay securely via Razorpay (UPI, GPay, PhonePe, Cards, NetBanking)
                  </p>

                  {(payMessage || order.paymentFailureReason) && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] font-semibold text-rose-800">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{payMessage || order.paymentFailureReason}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={payBusy}
                    onClick={handlePayWithRazorpay}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {payBusy
                      ? "Opening Razorpay..."
                      : order.paymentStatus === "FAILED"
                      ? `Retry Payment • ₹${order.grandTotal}`
                      : `Pay ₹${order.grandTotal} Now`}
                  </button>
                </div>
              )}

            {order.upiLink &&
              order.paymentMethod === "UPI" &&
              order.paymentStatus !== "PAID" &&
              !razorpayEnabled &&
              !order.razorpayOrderId && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-xs">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Scan & Pay via UPI
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Direct to {tenant.upiId}
                  </p>

                  <div className="mt-4 inline-flex rounded-2xl border border-slate-200 bg-white p-3">
                    <QRCodeSVG value={order.upiLink} size={160} />
                  </div>

                  <p className="mt-3 text-lg font-extrabold text-slate-900">
                    ₹{order.grandTotal}
                  </p>

                  <a
                    href={order.upiLink}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm"
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <Smartphone className="h-4 w-4" />
                    Open GPay / PhonePe / Paytm
                  </a>
                </div>
              )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Delivery Details
              </h3>
              <p className="mt-2 text-sm font-bold text-slate-900">
                {order.customer.recipientName} ({order.customer.label})
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {order.customer.flatAndBuilding}, {order.customer.streetArea} —{" "}
                {order.customer.pincode}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-700">
                📞 {order.customer.phone}
              </p>
              <div className="mt-3 border-t border-slate-100 pt-3 text-xs">
                <span className="font-semibold text-slate-500">Payment: </span>
                <span className="font-bold text-slate-900">
                  {order.paymentMethod} ({order.paymentStatus.replaceAll("_", " ")})
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={`https://wa.me/${tenant.whatsappNumber}?text=${whatsappSummary}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Send Receipt on WhatsApp
              </a>

              <button
                type="button"
                onClick={handleReorder}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reorder All Items
              </button>
            </div>
          </div>

          {/* Itemized Receipt */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:col-span-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <ClipboardList className="h-4 w-4 text-slate-500" />
                Ordered Items ({order.items.length})
              </h3>
              {order.totalSavings > 0 && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  Saved ₹{order.totalSavings}
                </span>
              )}
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {order.items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{item.emoji}</span>
                    <div>
                      <p className="font-bold text-slate-800">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.variantLabel} × {item.quantity} (₹{item.unitPrice}{" "}
                        each)
                      </p>
                    </div>
                  </div>
                  <span className="font-extrabold text-slate-900">
                    ₹{item.lineTotal}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Items Total</span>
                <span>₹{order.itemsTotal}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>
                  {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 text-base font-extrabold text-slate-900">
                <span>Grand Total</span>
                <span>₹{order.grandTotal}</span>
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
