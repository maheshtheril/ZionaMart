"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Leaf,
  MapPin,
  Search,
  ShoppingBasket,
  Sparkles,
  Star,
  Store,
  Truck,
  X,
} from "lucide-react";
import { GROCERY_CATEGORIES } from "@/lib/mock-stores";
import { GroceryProduct, StoreTenant } from "@/lib/types";
import { CartDrawer } from "./CartDrawer";
import { useCart } from "./CartContext";
import { ProductCard } from "./ProductCard";

interface StorefrontClientProps {
  tenant: StoreTenant;
  allTenants: StoreTenant[];
  products: GroceryProduct[];
}

export function StorefrontClient({
  tenant,
  allTenants,
  products,
}: StorefrontClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [onlyOrganic, setOnlyOrganic] = useState(false);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [pincodeInput, setPincodeInput] = useState(
    tenant.serviceablePincodes[0]
  );
  const [showPincodeBox, setShowPincodeBox] = useState(false);

  const { getCartTotals, setCartOpen, recentOrderIds } = useCart();
  const { itemCount, itemsTotal, totalSavings } = getCartTotals(tenant.slug);
  const orderCount = (recentOrderIds[tenant.slug] ?? []).length;

  const isServiceable = tenant.serviceablePincodes.includes(
    pincodeInput.trim()
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "All" && p.category !== selectedCategory) {
        return false;
      }
      if (onlyOrganic && !p.isOrganic) return false;
      if (onlyDeals && p.mrp <= p.sellingPrice) return false;

      if (!q) return true;
      const hay = [
        p.name,
        p.brand,
        p.category,
        ...p.searchKeywords,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [products, searchQuery, selectedCategory, onlyOrganic, onlyDeals]);

  return (
    <div className="min-h-screen bg-slate-50 pb-24 sm:pb-12">
      {/* Top Multi-Tenant Platform Bar */}
      <div className="border-b border-slate-200 bg-slate-900 px-4 py-1.5 text-[11px] text-slate-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 font-semibold text-lime-400 hover:underline"
            >
              <Store className="h-3.5 w-3.5" />
              All Demo Shops
            </Link>
            <span className="text-slate-500">•</span>
            <span className="hidden sm:inline text-slate-300">
              White-label Multi-Storefront:
            </span>
            <div className="flex items-center gap-1.5">
              {allTenants.map((t) => (
                <Link
                  key={t.slug}
                  href={`/${t.slug}`}
                  className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                    t.slug === tenant.slug
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {t.businessName.split(" ")[0]}
                </Link>
              ))}
            </div>
          </div>

          <Link
            href={`/${tenant.slug}/store-orders`}
            className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2.5 py-0.5 font-semibold text-amber-300 hover:bg-amber-400/25"
          >
            <ClipboardList className="h-3 w-3" />
            Shop Owner Order Desk
          </Link>
        </div>
      </div>

      {/* Sticky ZionaMart Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand + Area */}
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-white shadow-sm"
                style={{ backgroundColor: tenant.accentColor }}
              >
                🛒
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                    {tenant.businessName}
                  </h1>
                  <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 sm:inline-block">
                    {tenant.badgeText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPincodeBox((v) => !v)}
                  className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <MapPin
                    className="h-3.5 w-3.5"
                    style={{ color: tenant.accentColor }}
                  />
                  <span>
                    Delivering to{" "}
                    <strong className="text-slate-900">{pincodeInput}</strong> (
                    {tenant.areaLabel})
                  </span>
                </button>
              </div>
            </div>

            {/* Desktop Nav Actions */}
            <div className="flex items-center gap-2.5">
              <Link
                href={`/${tenant.slug}/orders`}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:inline-flex"
              >
                <ClipboardList className="h-4 w-4 text-slate-500" />
                My Orders
                {orderCount > 0 && (
                  <span className="rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">
                    {orderCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="flex items-center gap-2.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform active:scale-95"
                style={{ backgroundColor: tenant.accentColor }}
              >
                <ShoppingBasket className="h-4 w-4" />
                <div className="text-left leading-tight">
                  <div>
                    {itemCount} {itemCount === 1 ? "Item" : "Items"}
                  </div>
                  {itemsTotal > 0 && (
                    <div className="text-[11px] font-extrabold text-lime-100">
                      ₹{itemsTotal}
                    </div>
                  )}
                </div>
              </button>
            </div>
          </div>

          {/* Search & Pincode Popover */}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rice, atta, toor dal, milk, ghee, tomatoes..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {showPincodeBox && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-600">Pincode:</span>
                <input
                  type="text"
                  maxLength={6}
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value)}
                  className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-bold text-slate-900"
                />
                {isServiceable ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {tenant.expressMinutes}m Express
                  </span>
                ) : (
                  <span className="font-semibold text-rose-600">
                    Try {tenant.serviceablePincodes[0]}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-5">
        {/* Store Hero Banner */}
        <section
          className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-7"
          style={{
            background: `linear-gradient(135deg, ${tenant.accentColor} 0%, ${tenant.accentDarkColor} 100%)`,
          }}
        >
          <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                <Clock className="h-3.5 w-3.5 text-lime-200" />
                <span>
                  Express Delivery in {tenant.expressMinutes} mins • Or pick a
                  scheduled slot
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {tenant.tagline}
              </h2>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-white/90">
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/20 px-2.5 py-1">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  {tenant.rating} ({tenant.reviewCount}+ neighborhood reviews)
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/20 px-2.5 py-1">
                  <Truck className="h-3.5 w-3.5 text-lime-200" />
                  Free delivery above ₹{tenant.freeDeliveryAbove}
                </span>
                {tenant.supportsKhata && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-black/20 px-2.5 py-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                    Monthly Khata & UPI Accepted
                  </span>
                )}
              </div>
            </div>

            <div className="hidden rounded-2xl border border-white/20 bg-white/10 p-4 text-xs backdrop-blur-xs md:block">
              <p className="font-bold uppercase tracking-wider text-lime-200">
                Serviceable Pincodes
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tenant.serviceablePincodes.map((pin) => (
                  <button
                    key={pin}
                    type="button"
                    onClick={() => setPincodeInput(pin)}
                    className={`rounded-md px-2 py-1 font-bold transition-colors ${
                      pincodeInput === pin
                        ? "bg-white text-slate-900"
                        : "bg-white/15 text-white hover:bg-white/25"
                    }`}
                  >
                    {pin}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-[11px] text-white/80">
                Direct from {tenant.areaLabel}
              </p>
            </div>
          </div>
        </section>

        {/* Category Rail + Quick Filters */}
        <section className="mt-6">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-2">
            {GROCERY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                    active
                      ? "text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                  style={
                    active ? { backgroundColor: tenant.accentColor } : undefined
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyOrganic((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  onlyOrganic
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Leaf className="h-3.5 w-3.5" />
                Organic Only
              </button>
              <button
                type="button"
                onClick={() => setOnlyDeals((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  onlyDeals
                    ? "border-rose-500 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                🏷️ Value Deals
              </button>
            </div>
            <p className="text-xs font-medium text-slate-500">
              Showing {filteredProducts.length} products
            </p>
          </div>
        </section>

        {/* Product Grid */}
        <section className="mt-4">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-3xl">🔍</p>
              <h3 className="mt-2 text-base font-bold text-slate-800">
                No matching items found
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your filters or searching e.g. &ldquo;rice&rdquo;,
                &ldquo;dal&rdquo;, &ldquo;milk&rdquo;, or &ldquo;ghee&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                  setOnlyOrganic(false);
                  setOnlyDeals(false);
                }}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  tenantSlug={tenant.slug}
                  accentColor={tenant.accentColor}
                  product={product}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Floating Cart Bar on Mobile when items in basket */}
      {itemCount > 0 && (
        <div className="fixed bottom-16 left-4 right-4 z-30 sm:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-white shadow-xl"
            style={{ backgroundColor: tenant.accentColor }}
          >
            <div className="text-left">
              <p className="text-xs font-bold">
                {itemCount} {itemCount === 1 ? "Item" : "Items"} • ₹{itemsTotal}
              </p>
              {totalSavings > 0 && (
                <p className="text-[10px] text-lime-100">
                  Saving ₹{totalSavings} vs MRP
                </p>
              )}
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide">
              View Basket →
            </span>
          </button>
        </div>
      )}

      {/* Mobile PWA Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 text-[11px] font-semibold text-slate-600 sm:hidden">
        <Link
          href={`/${tenant.slug}`}
          className="flex flex-col items-center gap-0.5 text-slate-900"
        >
          <Store className="h-4 w-4" />
          <span>Shop</span>
        </Link>
        <Link
          href={`/${tenant.slug}/orders`}
          className="flex flex-col items-center gap-0.5"
        >
          <ClipboardList className="h-4 w-4" />
          <span>Orders</span>
        </Link>
        <Link
          href={`/${tenant.slug}/store-orders`}
          className="flex flex-col items-center gap-0.5"
        >
          <Truck className="h-4 w-4" />
          <span>Shop Desk</span>
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center gap-0.5"
        >
          <ShoppingBasket className="h-4 w-4" />
          <span>Cart ({itemCount})</span>
        </button>
      </nav>

      <CartDrawer tenant={tenant} />
    </div>
  );
}
