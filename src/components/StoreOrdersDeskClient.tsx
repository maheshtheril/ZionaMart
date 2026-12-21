"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Boxes,
  CheckCircle2,
  ClipboardList,
  History,
  Lock,
  LogOut,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  Store,
  Truck,
  XCircle,
} from "lucide-react";
import {
  AdminOverviewStats,
  OnlineOrder,
  OrderStatus,
  StoreTenant,
} from "@/lib/types";
import { InventoryManagerPanel } from "./admin/InventoryManagerPanel";
import { PurchasesPanel } from "./admin/PurchasesPanel";
import { StockLedgerPanel } from "./admin/StockLedgerPanel";
import { StoreSettingsPanel } from "./admin/StoreSettingsPanel";

type AdminTab = "orders" | "inventory" | "purchases" | "ledger" | "settings";

interface StoreOrdersDeskClientProps {
  tenant: StoreTenant;
  initialOrders: OnlineOrder[];
  initialAuthenticated: boolean;
}

export function StoreOrdersDeskClient({
  tenant: initialTenant,
  initialOrders,
  initialAuthenticated,
}: StoreOrdersDeskClientProps) {
  const [tenant, setTenant] = useState<StoreTenant>(initialTenant);
  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [passcode, setPasscode] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [orders, setOrders] = useState<OnlineOrder[]>(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleAuthExpired = useCallback(() => {
    setAuthenticated(false);
    setOrders([]);
  }, []);

  const refreshOverview = useCallback(async () => {
    try {
      const res = await fetch(`/api/stores/${tenant.slug}/admin/overview`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      const data = await res.json();
      if (res.ok && data.success) {
        setStats(data.stats);
        if (data.tenant) setTenant(data.tenant);
      }
    } catch {
      // Ignore silent overview refresh failures
    }
  }, [tenant.slug, handleAuthExpired]);

  useEffect(() => {
    if (authenticated) {
      void refreshOverview();
    }
  }, [authenticated, refreshOverview]);

  const refreshOrders = async () => {
    setRefreshing(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/stores/${tenant.slug}/orders`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setOrders([]);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Unable to refresh orders");
        return;
      }
      setOrders(data.orders);
    } catch {
      setActionError("Network error while refreshing orders");
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantSlug: tenant.slug, passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.error || "Invalid passcode");
        return;
      }
      setPasscode("");
      setAuthenticated(true);
      await Promise.all([refreshOrders(), refreshOverview()]);
    } catch {
      setAuthError("Network error while signing in");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/staff/logout", { method: "POST" });
    setAuthenticated(false);
    setOrders([]);
  };

  const updateOrder = async (
    orderId: string,
    payload: { status: OrderStatus } | { action: "MARK_PAID" }
  ) => {
    setBusyId(orderId);
    setActionError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setAuthenticated(false);
        setOrders([]);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        setActionError(data.error || "Failed to update order");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? data.order : o))
      );
    } catch {
      setActionError("Network error while updating order");
    } finally {
      setBusyId(null);
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-16">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-lime-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Shopkeeper Staff Access
              </p>
              <h1 className="text-lg font-extrabold text-slate-900">
                {tenant.businessName}
              </h1>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600">
            Enter your store staff passcode to manage orders, inventory, GST
            purchases, stock ledger, and store settings.
          </p>

          {authError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Staff Passcode
              </label>
              <input
                type="password"
                required
                autoFocus
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter shop staff passcode"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-lime-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {authBusy ? "Verifying..." : "Open Store Admin Portal"}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4 text-center">
            <Link
              href={`/${tenant.slug}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-lime-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-lime-400">
                Store Admin &amp; Operations Portal
              </span>
            </div>
            <h1 className="mt-0.5 text-lg font-extrabold">
              {tenant.businessName}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void refreshOrders();
                void refreshOverview();
              }}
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
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-white/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Portal Navigation Tabs */}
        <div className="mx-auto max-w-6xl px-4">
          <nav className="flex gap-1 overflow-x-auto pb-2 text-xs font-bold">
            {(
              [
                {
                  id: "orders",
                  label: `Orders (${orders.length})`,
                  icon: ClipboardList,
                },
                {
                  id: "inventory",
                  label: stats
                    ? `Inventory (${stats.activeProducts})`
                    : "Inventory & Catalog",
                  icon: Boxes,
                },
                {
                  id: "purchases",
                  label: "Purchases (Stock-In)",
                  icon: Receipt,
                },
                {
                  id: "ledger",
                  label: "Stock Ledger",
                  icon: History,
                },
                {
                  id: "settings",
                  label: "Store & ZionaPOS",
                  icon: Settings,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 transition-colors ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
        {activeTab === "inventory" && (
          <InventoryManagerPanel
            tenantSlug={tenant.slug}
            stats={stats}
            onRefreshOverview={refreshOverview}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {activeTab === "purchases" && (
          <PurchasesPanel
            tenantSlug={tenant.slug}
            onPurchaseSaved={refreshOverview}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {activeTab === "ledger" && (
          <StockLedgerPanel
            tenantSlug={tenant.slug}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {activeTab === "settings" && (
          <StoreSettingsPanel
            tenant={tenant}
            zionaPosSyncConfigured={stats?.zionaPosSyncConfigured ?? false}
            onTenantUpdated={(updated) => setTenant(updated)}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {activeTab === "orders" && (
          <>
            {actionError && (
              <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
            <p className="text-4xl">🛎️</p>
            <h2 className="mt-3 text-base font-extrabold text-slate-900">
              No incoming online orders yet
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              New orders placed on the storefront will appear here for staff to
              pack and dispatch.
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
            {orders.map((order) => {
              const isTerminal =
                order.status === "DELIVERED" || order.status === "CANCELLED";
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-slate-900">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${
                            order.status === "CANCELLED"
                              ? "bg-rose-600"
                              : order.status === "DELIVERED"
                              ? "bg-emerald-600"
                              : "bg-slate-900"
                          }`}
                        >
                          {order.status.replaceAll("_", " ")}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            order.paymentStatus === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : order.paymentStatus === "FAILED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {order.paymentMethod} •{" "}
                          {order.paymentStatus.replaceAll("_", " ")}
                          {order.razorpayPaymentId
                            ? ` (${order.razorpayPaymentId})`
                            : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        <strong>{order.customer.recipientName}</strong> • 📞{" "}
                        {order.customer.phone} • {order.customer.flatAndBuilding},{" "}
                        {order.customer.streetArea} — {order.customer.pincode}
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
                      disabled={
                        busyId === order.id ||
                        isTerminal ||
                        order.status !== "PLACED"
                      }
                      onClick={() => updateOrder(order.id, { status: "PACKING" })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-40"
                    >
                      <Package className="h-3.5 w-3.5" />
                      Start Packing
                    </button>
                    <button
                      type="button"
                      disabled={
                        busyId === order.id ||
                        isTerminal ||
                        order.status === "OUT_FOR_DELIVERY"
                      }
                      onClick={() =>
                        updateOrder(order.id, { status: "OUT_FOR_DELIVERY" })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      Send Out for Delivery
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id || isTerminal}
                      onClick={() =>
                        updateOrder(order.id, { status: "DELIVERED" })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Delivered
                    </button>

                    {order.paymentMethod === "UPI" &&
                      (order.paymentStatus === "PENDING_VERIFICATION" ||
                        order.paymentStatus === "FAILED") &&
                      order.status !== "CANCELLED" && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() =>
                            updateOrder(order.id, { action: "MARK_PAID" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Confirm UPI Paid
                        </button>
                      )}

                    {!isTerminal && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Cancel order ${order.orderNumber}? Stock will be restored.`
                            )
                          ) {
                            updateOrder(order.id, { status: "CANCELLED" });
                          }
                        }}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
}
