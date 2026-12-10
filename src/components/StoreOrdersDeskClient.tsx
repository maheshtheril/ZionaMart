"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Package,
  RefreshCw,
  Store,
  Truck,
} from "lucide-react";
import { OnlineOrder, OrderStatus, StoreTenant } from "@/lib/types";

interface StoreOrdersDeskClientProps {
  tenant: StoreTenant;
  initialOrders: OnlineOrder[];
}

export function StoreOrdersDeskClient({
  tenant,
  initialOrders,
}: StoreOrdersDeskClientProps) {
  const [orders, setOrders] = useState<OnlineOrder[]>(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshOrders = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/stores/${tenant.slug}/orders`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) setOrders(data.orders);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const changeStatus = async (orderId: string, status: OrderStatus) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.order) {
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? data.order : o))
          );
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-lime-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-lime-400">
                Shopkeeper Order Desk (ZionaPOS Bridge Preview)
              </span>
            </div>
            <h1 className="mt-0.5 text-lg font-extrabold">
              {tenant.businessName}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshOrders}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <Link
              href={`/${tenant.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-lime-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-lime-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Customer Store
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
            <p className="text-4xl">🛎️</p>
            <h2 className="mt-3 text-base font-extrabold text-slate-900">
              No incoming online orders yet
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Place a test order in the Customer Storefront, and it will appear
              here immediately for shop staff to pack & dispatch.
            </p>
            <Link
              href={`/${tenant.slug}`}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: tenant.accentColor }}
            >
              Go to Customer Storefront
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {order.status.replaceAll("_", " ")}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        {order.paymentMethod}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      <strong>{order.customer.recipientName}</strong> • 📞{" "}
                      {order.customer.phone} • {order.customer.flatAndBuilding},{" "}
                      {order.customer.pincode}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-lime-700">
                      {order.deliverySlotLabel}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-extrabold text-slate-900">
                      ₹{order.grandTotal}
                    </p>
                    <Link
                      href={`/${tenant.slug}/orders/${order.id}`}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Open Customer Tracking Link →
                    </Link>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {order.items.map((item) => (
                    <span
                      key={item.variantId}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {item.emoji} {item.name} ({item.variantLabel}) ×{" "}
                      <strong>{item.quantity}</strong>
                    </span>
                  ))}
                </div>

                {order.notes && (
                  <p className="mt-2.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                    Note: {order.notes}
                  </p>
                )}

                {/* Action buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={busyId === order.id || order.status === "PACKING"}
                    onClick={() => changeStatus(order.id, "PACKING")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-40"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Start Packing
                  </button>
                  <button
                    type="button"
                    disabled={
                      busyId === order.id || order.status === "OUT_FOR_DELIVERY"
                    }
                    onClick={() => changeStatus(order.id, "OUT_FOR_DELIVERY")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Send Out for Delivery
                  </button>
                  <button
                    type="button"
                    disabled={busyId === order.id || order.status === "DELIVERED"}
                    onClick={() => changeStatus(order.id, "DELIVERED")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Delivered
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
