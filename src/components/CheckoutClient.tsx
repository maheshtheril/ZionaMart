"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  BookOpen,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import {
  CustomerAddress,
  DeliverySlot,
  PaymentMethod,
  StoreTenant,
} from "@/lib/types";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { useCart } from "./CartContext";
import { SiteFooter } from "./SiteFooter";

interface CheckoutClientProps {
  tenant: StoreTenant;
  slots: DeliverySlot[];
  razorpayEnabled?: boolean;
}

export function CheckoutClient({
  tenant,
  slots,
  razorpayEnabled = false,
}: CheckoutClientProps) {
  const router = useRouter();
  const {
    isHydrated,
    getCart,
    getCartTotals,
    clearCart,
    savedAddress,
    saveAddress,
    recordOrderId,
  } = useCart();

  const items = getCart(tenant.slug);
  const { itemsTotal, mrpTotal, totalSavings } = getCartTotals(tenant.slug);

  const [selectedSlotId, setSelectedSlotId] = useState(slots[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [address, setAddress] = useState<CustomerAddress>({
    label: "Home",
    recipientName: "",
    phone: "",
    flatAndBuilding: "",
    streetArea: "",
    landmark: "",
    pincode: tenant.serviceablePincodes[0],
  });

  useEffect(() => {
    if (savedAddress) {
      setAddress(savedAddress);
    }
  }, [savedAddress]);

  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];
  const isPickup = selectedSlot?.mode === "PICKUP";
  const cleanPincode = address.pincode.trim();
  const isPincodeServiceable = isPickup || /^\d{6}$/.test(cleanPincode);

  const deliveryFee =
    selectedSlot?.feeOverride !== undefined
      ? selectedSlot.feeOverride
      : itemsTotal >= tenant.freeDeliveryAbove
      ? 0
      : tenant.deliveryFee;

  const grandTotal = itemsTotal + deliveryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isPincodeServiceable) {
      setErrorMsg(
        "Please enter a valid 6-digit delivery pincode (or select Counter Self-Pickup)."
      );
      return;
    }

    setSubmitting(true);
    try {
      saveAddress(address);

      const res = await fetch(`/api/stores/${tenant.slug}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: selectedSlot.id,
          paymentMethod,
          notes: notes.trim() || undefined,
          customer: address,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        setErrorMsg(data.error || "Could not place order. Please try again.");
        setSubmitting(false);
        return;
      }

      recordOrderId(tenant.slug, data.order.id);
      clearCart(tenant.slug);

      if (data.razorpay) {
        await openRazorpayCheckout({
          razorpay: data.razorpay,
          order: data.order,
          businessName: tenant.businessName,
          accentColor: tenant.accentColor,
          onVerified: () => {
            router.push(`/${tenant.slug}/orders/${data.order.id}`);
          },
          onDismissOrPending: () => {
            router.push(`/${tenant.slug}/orders/${data.order.id}?pay=pending`);
          },
        });
        return;
      }

      router.push(`/${tenant.slug}/orders/${data.order.id}`);
    } catch {
      setErrorMsg("Network error while placing order. Please retry.");
      setSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">
        Loading your basket...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-4xl">🛒</p>
          <h2 className="mt-3 text-lg font-extrabold text-slate-900">
            Your basket is empty
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Add groceries from {tenant.businessName} before checking out.
          </p>
          <Link
            href={`/${tenant.slug}`}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
            style={{ backgroundColor: tenant.accentColor }}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <Link
            href={`/${tenant.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {tenant.businessName}
          </Link>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            Secure Checkout
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Checkout & Delivery Slot
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Ordering from <strong>{tenant.businessName}</strong> ({tenant.areaLabel})
        </p>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-6 grid gap-6 lg:grid-cols-3"
        >
          {/* Left 2 columns: Address, Delivery Slot, Payment */}
          <div className="space-y-6 lg:col-span-2">
            {/* 1. Delivery Address */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <MapPin
                    className="h-4 w-4"
                    style={{ color: tenant.accentColor }}
                  />
                  1. Delivery Address
                </h2>
                <div className="flex gap-1.5">
                  {(["Home", "Office", "Other"] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddress((a) => ({ ...a, label: lbl }))}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        address.label === lbl
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Rajesh Nair"
                    value={address.recipientName}
                    onChange={(e) =>
                      setAddress((a) => ({ ...a, recipientName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-lime-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Mobile Number *
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="10-digit WhatsApp / mobile"
                    value={address.phone}
                    onChange={(e) =>
                      setAddress((a) => ({ ...a, phone: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-lime-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Flat / House No., Apartment / Villa Name *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Villa 14, Palm Meadows / Apt 3B"
                    value={address.flatAndBuilding}
                    onChange={(e) =>
                      setAddress((a) => ({
                        ...a,
                        flatAndBuilding: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-lime-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Street / Neighborhood *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Mavoor Road, Nadakkavu, Beach Road"
                    value={address.streetArea}
                    onChange={(e) =>
                      setAddress((a) => ({ ...a, streetArea: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-lime-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Pincode *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={6}
                    value={address.pincode}
                    onChange={(e) =>
                      setAddress((a) => ({ ...a, pincode: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold focus:border-lime-600 focus:outline-none"
                  />
                  {isPincodeServiceable ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      {cleanPincode.startsWith("673")
                        ? `${tenant.city} Express Delivery`
                        : "Doorstep Delivery Available"}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      Enter a valid 6-digit pincode
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Delivery Slot Picker */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Clock
                  className="h-4 w-4"
                  style={{ color: tenant.accentColor }}
                />
                2. Choose Delivery Speed / Time Slot
              </h2>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {slots.map((slot) => {
                  const selected = slot.id === selectedSlotId;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`flex flex-col items-start rounded-xl border-2 p-3 text-left transition-all ${
                        selected
                          ? "bg-lime-50/50 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                      style={
                        selected
                          ? { borderColor: tenant.accentColor }
                          : undefined
                      }
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-700">
                          {slot.dayLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          {slot.mode === "PICKUP" ? (
                            <Store className="h-3 w-3" />
                          ) : (
                            <Truck className="h-3 w-3" />
                          )}
                          {slot.spotsLeft} slots left
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-extrabold text-slate-900">
                        {slot.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {slot.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Payment Method */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <QrCode
                  className="h-4 w-4"
                  style={{ color: tenant.accentColor }}
                />
                3. Payment Mode
              </h2>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("UPI")}
                  className={`rounded-xl border-2 p-3 text-left ${
                    paymentMethod === "UPI"
                      ? "bg-lime-50/50"
                      : "border-slate-200"
                  }`}
                  style={
                    paymentMethod === "UPI"
                      ? { borderColor: tenant.accentColor }
                      : undefined
                  }
                >
                  <QrCode className="h-5 w-5 text-lime-700" />
                  <p className="mt-2 text-xs font-extrabold text-slate-900">
                    {razorpayEnabled
                      ? "Online Pay (UPI / Cards)"
                      : "UPI QR / GPay"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {razorpayEnabled
                      ? "GPay, PhonePe, Cards & NetBanking"
                      : "Instant dynamic UPI QR to store"}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("COD")}
                  className={`rounded-xl border-2 p-3 text-left ${
                    paymentMethod === "COD"
                      ? "bg-lime-50/50"
                      : "border-slate-200"
                  }`}
                  style={
                    paymentMethod === "COD"
                      ? { borderColor: tenant.accentColor }
                      : undefined
                  }
                >
                  <Banknote className="h-5 w-5 text-emerald-700" />
                  <p className="mt-2 text-xs font-extrabold text-slate-900">
                    Pay on Delivery
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Cash or UPI scan at your doorstep
                  </p>
                </button>

                {tenant.supportsKhata && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("KHATA")}
                    className={`rounded-xl border-2 p-3 text-left ${
                      paymentMethod === "KHATA"
                        ? "bg-lime-50/50"
                        : "border-slate-200"
                    }`}
                    style={
                      paymentMethod === "KHATA"
                        ? { borderColor: tenant.accentColor }
                        : undefined
                    }
                  >
                    <BookOpen className="h-5 w-5 text-amber-700" />
                    <p className="mt-2 text-xs font-extrabold text-slate-900">
                      Monthly Khata
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Add to monthly store account
                    </p>
                  </button>
                )}
              </div>

              <div className="mt-4">
                <label className="block text-[11px] font-bold text-slate-600">
                  Instructions for Shop Packer / Rider (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Call before ringing bell, pick medium-ripe tomatoes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-lime-600 focus:outline-none"
                />
              </div>
            </section>
          </div>

          {/* Right Column: Order Summary */}
          <div>
            <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold text-slate-900">
                Bill Summary ({items.length} items)
              </h2>

              <div className="mt-3 max-h-56 space-y-2 overflow-y-auto border-b border-slate-100 pb-3">
                {items.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold text-slate-800">
                        {item.emoji} {item.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.variantLabel} × {item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-slate-900">
                      ₹{item.sellingPrice * item.quantity}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Total MRP</span>
                  <span>₹{mrpTotal}</span>
                </div>
                {totalSavings > 0 && (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>Store Discount</span>
                    <span>− ₹{totalSavings}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span>
                    {deliveryFee === 0 ? (
                      <span className="font-bold text-emerald-700">FREE</span>
                    ) : (
                      `₹${deliveryFee}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-extrabold text-slate-900">
                  <span>To Pay</span>
                  <span>₹{grandTotal}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 w-full rounded-xl px-4 py-3.5 text-sm font-extrabold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: tenant.accentColor }}
              >
                {submitting
                  ? "Placing Order..."
                  : `Place Order • ₹${grandTotal}`}
              </button>
              <p className="mt-2.5 text-center text-[11px] text-slate-400">
                100% genuine items billed by {tenant.businessName} (MAHESH
                THERIL). By ordering, you agree to our{" "}
                <Link href="/terms" className="underline hover:text-slate-600">
                  Terms
                </Link>{" "}
                &amp;{" "}
                <Link
                  href="/refund-policy"
                  className="underline hover:text-slate-600"
                >
                  Refund Policy
                </Link>
                .
              </p>
            </div>
          </div>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}
