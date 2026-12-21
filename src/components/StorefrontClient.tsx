"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  LocateFixed,
  Leaf,
  Loader2,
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
import { SiteFooter } from "./SiteFooter";

interface StorefrontClientProps {
  tenant: StoreTenant;
  allTenants?: StoreTenant[];
  products: GroceryProduct[];
  totalCount?: number;
  hasMore?: boolean;
}

export function StorefrontClient({
  tenant,
  products: initialProducts,
  totalCount: initialTotalCount,
  hasMore: initialHasMore,
}: StorefrontClientProps) {
  const [items, setItems] = useState<GroceryProduct[]>(initialProducts);
  const [totalCount, setTotalCount] = useState<number>(
    initialTotalCount ?? initialProducts.length
  );
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore ?? false);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [onlyOrganic, setOnlyOrganic] = useState(false);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [pincodeInput, setPincodeInput] = useState(
    tenant.serviceablePincodes[0]
  );
  const [areaInput, setAreaInput] = useState(tenant.areaLabel);
  const [showPincodeBox, setShowPincodeBox] = useState(false);
  const [locating, setLocating] = useState(false);

  const isFirstFilterRender = useRef(true);
  const cacheRef = useRef<
    Map<
      string,
      { products: GroceryProduct[]; totalCount: number; hasMore: boolean }
    >
  >(new Map());

  const makeCacheKey = (
    cat: string,
    q: string,
    organic: boolean,
    deals: boolean
  ) => `${cat}|${q}|${organic ? 1 : 0}|${deals ? 1 : 0}`;

  // Seed initial "All" page into client cache immediately
  if (!cacheRef.current.has(makeCacheKey("All", "", false, false))) {
    cacheRef.current.set(makeCacheKey("All", "", false, false), {
      products: initialProducts,
      totalCount: initialTotalCount ?? initialProducts.length,
      hasMore: initialHasMore ?? false,
    });
  }

  const { getCartTotals, setCartOpen, recentOrderIds, savedAddress, saveAddress } = useCart();
  const { itemCount, itemsTotal, totalSavings } = getCartTotals(tenant.slug);
  const orderCount = (recentOrderIds[tenant.slug] ?? []).length;

  useEffect(() => {
    if (savedAddress?.pincode) setPincodeInput(savedAddress.pincode);
    if (savedAddress?.streetArea) setAreaInput(savedAddress.streetArea);
  }, [savedAddress]);

  const isValidPincode = /^\d{6}$/.test(pincodeInput.trim());

  const applyDeliveryLocation = (area: string, pincode: string) => {
    const cleanArea = area.trim() || tenant.areaLabel;
    const cleanPin = pincode.trim();
    setAreaInput(cleanArea);
    setPincodeInput(cleanPin);
    saveAddress({
      label: savedAddress?.label ?? "Home",
      recipientName: savedAddress?.recipientName ?? "",
      phone: savedAddress?.phone ?? "",
      flatAndBuilding: savedAddress?.flatAndBuilding ?? "",
      streetArea: cleanArea,
      landmark: savedAddress?.landmark ?? "",
      pincode: cleanPin,
    });
  };

  const detectGpsLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `/api/geocode/reverse?lat=${encodeURIComponent(
              latitude
            )}&lon=${encodeURIComponent(longitude)}`
          );
          if (res.ok) {
            const data = await res.json();
            const area = data.area || tenant.areaLabel;
            const pin = data.pincode || pincodeInput;
            applyDeliveryLocation(area, pin);
            setShowPincodeBox(false);
          }
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Background-prefetch top categories shortly after mount so category clicks feel instant
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      for (const cat of GROCERY_CATEGORIES) {
        if (cancelled || cat === "All") continue;
        const key = makeCacheKey(cat, "", false, false);
        if (cacheRef.current.has(key)) continue;
        try {
          const params = new URLSearchParams({
            category: cat,
            page: "1",
            pageSize: "40",
          });
          const res = await fetch(
            `/api/stores/${tenant.slug}/products?${params.toString()}`
          );
          if (!res.ok) continue;
          const data = await res.json();
          if (data.success && !cancelled) {
            cacheRef.current.set(key, {
              products: data.products,
              totalCount: data.totalCount,
              hasMore: data.hasMore,
            });
          }
        } catch {
          // Ignore background prefetch errors
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tenant.id, tenant.slug]);

  useEffect(() => {
    if (isFirstFilterRender.current) {
      isFirstFilterRender.current = false;
      return;
    }

    const key = makeCacheKey(
      selectedCategory,
      debouncedQuery,
      onlyOrganic,
      onlyDeals
    );
    const cached = cacheRef.current.get(key);
    if (cached) {
      setItems(cached.products);
      setTotalCount(cached.totalCount);
      setHasMore(cached.hasMore);
      setPage(1);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchFiltered = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          category: selectedCategory,
          page: "1",
          pageSize: "40",
        });
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (onlyOrganic) params.set("organic", "1");
        if (onlyDeals) params.set("deals", "1");

        const res = await fetch(
          `/api/stores/${tenant.slug}/products?${params.toString()}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.success) {
          cacheRef.current.set(key, {
            products: data.products,
            totalCount: data.totalCount,
            hasMore: data.hasMore,
          });
          setItems(data.products);
          setTotalCount(data.totalCount);
          setHasMore(data.hasMore);
          setPage(1);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          // Keep current items if network hiccups
        }
      } finally {
        setLoading(false);
      }
    };

    fetchFiltered();
    return () => controller.abort();
  }, [
    tenant.id,
    tenant.slug,
    selectedCategory,
    debouncedQuery,
    onlyOrganic,
    onlyDeals,
  ]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const params = new URLSearchParams({
        category: selectedCategory,
        page: String(nextPage),
        pageSize: "40",
      });
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (onlyOrganic) params.set("organic", "1");
      if (onlyDeals) params.set("deals", "1");

      const res = await fetch(
        `/api/stores/${tenant.slug}/products?${params.toString()}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setItems((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = (data.products as GroceryProduct[]).filter(
            (p) => !existingIds.has(p.id)
          );
          return [...prev, ...fresh];
        });
        setTotalCount(data.totalCount);
        setHasMore(data.hasMore);
        setPage(nextPage);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 sm:pb-0">
      {/* Sticky Store Header */}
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
                    <strong className="text-slate-900">{areaInput}</strong>
                    {pincodeInput ? ` • ${pincodeInput}` : ""}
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
                placeholder="Search 1,000+ groceries, brands, biscuits, oils, shampoos..."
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
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <input
                  type="text"
                  placeholder="Area (e.g. Mavoor Rd)"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="w-36 rounded-md border border-slate-300 bg-white px-2 py-1 font-medium text-slate-900"
                />
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Pincode"
                  value={pincodeInput}
                  onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, ""))}
                  className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    applyDeliveryLocation(areaInput, pincodeInput);
                    setShowPincodeBox(false);
                  }}
                  className="rounded-md px-2.5 py-1 font-bold text-white"
                  style={{ backgroundColor: tenant.accentColor }}
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={detectGpsLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-spin" : ""}`} />
                  {locating ? "Detecting..." : "Use GPS"}
                </button>
                {isValidPincode ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {tenant.expressMinutes}m Delivery
                  </span>
                ) : (
                  <span className="font-semibold text-rose-600">
                    Enter 6-digit pincode
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Sticky Category Navigation Rail (stays visible while scrolling) */}
          <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-2.5 pb-0.5">
            {GROCERY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    if (window.scrollY > 180) {
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? "text-white shadow-sm"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/20 px-2.5 py-1">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  {tenant.supportsKhata
                    ? "Monthly Khata & UPI Accepted"
                    : "UPI & Cash on Delivery"}
                </span>
              </div>
            </div>

            <div className="hidden max-w-xs rounded-2xl border border-white/20 bg-white/10 p-4 text-xs backdrop-blur-xs md:block">
              <p className="font-bold uppercase tracking-wider text-lime-200">
                {tenant.city} Delivery Zones
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tenant.serviceablePincodes.slice(0, 6).map((pin) => (
                  <button
                    key={pin}
                    type="button"
                    onClick={() => applyDeliveryLocation(tenant.areaLabel, pin)}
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
                Delivering across {tenant.city} & nearby pincodes
              </p>
            </div>
          </div>
        </section>

        {/* Quick Filters & Result Count */}
        <section className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
              {loading ? (
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching catalog...
                </span>
              ) : (
                <>
                  Showing {items.length} of {totalCount} products
                </>
              )}
            </p>
          </div>
        </section>

        {/* Product Grid */}
        <section className="mt-4">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-3"
                >
                  <div className="h-36 w-full rounded-xl bg-slate-100" />
                  <div className="mt-3 h-3 w-16 rounded bg-slate-100" />
                  <div className="mt-2 h-4 w-full rounded bg-slate-100" />
                  <div className="mt-1 h-4 w-2/3 rounded bg-slate-100" />
                  <div className="mt-4 h-8 w-full rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-3xl">
                {totalCount === 0 && !searchQuery && selectedCategory === "All"
                  ? "🛒"
                  : "🔍"}
              </p>
              <h3 className="mt-2 text-base font-bold text-slate-800">
                {totalCount === 0 && !searchQuery && selectedCategory === "All"
                  ? "Fresh inventory is being stocked"
                  : "No matching items found"}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {totalCount === 0 && !searchQuery && selectedCategory === "All"
                  ? "Store staff can add real products, upload CSV, or record GST purchases in the Store Admin Portal."
                  : "Try clearing your filters or searching e.g. \u201crice\u201d, \u201cbiscuit\u201d, \u201cmilk\u201d, or \u201cshampoo\u201d."}
              </p>
              {totalCount === 0 && !searchQuery && selectedCategory === "All" ? (
                <Link
                  href={`/${tenant.slug}/store-orders`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Open Store Admin Portal
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setDebouncedQuery("");
                    setSelectedCategory("All");
                    setOnlyOrganic(false);
                    setOnlyDeals(false);
                  }}
                  className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {items.map((product) => (
                  <ProductCard
                    key={product.id}
                    tenantSlug={tenant.slug}
                    accentColor={tenant.accentColor}
                    product={product}
                  />
                ))}
              </div>

              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading more products...
                      </>
                    ) : (
                      <>
                        Load More Products ({totalCount - items.length} remaining)
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <SiteFooter />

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
