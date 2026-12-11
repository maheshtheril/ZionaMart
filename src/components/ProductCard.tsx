"use client";

import React, { useState } from "react";
import { ChevronDown, Leaf, Minus, Plus, Scale } from "lucide-react";
import { GroceryProduct } from "@/lib/types";
import { useCart } from "./CartContext";

interface ProductCardProps {
  tenantSlug: string;
  accentColor: string;
  product: GroceryProduct;
}

export function ProductCard({
  tenantSlug,
  accentColor,
  product,
}: ProductCardProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0].id
  );
  const [imgFailed, setImgFailed] = useState(false);
  const { getCart, addItem, updateQty } = useCart();

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const cartItems = getCart(tenantSlug);
  const cartEntry = cartItems.find((i) => i.variantId === selectedVariant.id);
  const qty = cartEntry?.quantity ?? 0;

  const discountPct =
    selectedVariant.mrp > selectedVariant.sellingPrice
      ? Math.round(
          ((selectedVariant.mrp - selectedVariant.sellingPrice) /
            selectedVariant.mrp) *
            100
        )
      : 0;

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm transition-all hover:border-lime-300 hover:shadow-md">
      {/* Top badges & illustration */}
      <div>
        <div
          className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-xl transition-transform duration-200 group-hover:scale-[1.01]"
          style={{
            backgroundColor:
              product.imageUrl && !imgFailed ? "#ffffff" : product.bgTint,
          }}
        >
          {discountPct > 0 && (
            <span className="absolute left-2 top-2 z-10 rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm">
              {discountPct}% OFF
            </span>
          )}

          <div className="absolute right-2 top-2 z-10 flex gap-1">
            {product.isOrganic && (
              <span
                title="Organic"
                className="flex items-center gap-0.5 rounded-full bg-emerald-700/90 px-1.5 py-0.5 text-[10px] font-semibold text-white"
              >
                <Leaf className="h-2.5 w-2.5" />
                Organic
              </span>
            )}
            {product.isLooseItem && !product.isOrganic && (
              <span
                title="Store weighed loose pack"
                className="flex items-center gap-0.5 rounded-full bg-amber-800/85 px-1.5 py-0.5 text-[10px] font-semibold text-white"
              >
                <Scale className="h-2.5 w-2.5" />
                Fresh Pack
              </span>
            )}
          </div>

          {product.imageUrl && !imgFailed ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain p-2.5"
            />
          ) : (
            <span
              className="text-5xl select-none drop-shadow-sm"
              role="img"
              aria-label={product.name}
            >
              {product.emoji}
            </span>
          )}
        </div>

        {/* Brand & Title */}
        <div className="mt-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {product.brand}
          </p>
          <h3 className="mt-0.5 line-clamp-2 min-h-[2.4rem] text-sm font-semibold leading-snug text-slate-800">
            {product.name}
          </h3>
        </div>
      </div>

      {/* Pack Variant Selector + Price + Add Button */}
      <div className="mt-2.5 space-y-2.5">
        {product.variants.length > 1 ? (
          <div className="relative">
            <select
              aria-label={`Pack size for ${product.name}`}
              value={selectedVariant.id}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 pr-7 text-xs font-medium text-slate-700 focus:border-lime-600 focus:outline-none"
            >
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — ₹{v.sellingPrice}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          </div>
        ) : (
          <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600">
            {selectedVariant.label}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold text-slate-900">
                ₹{selectedVariant.sellingPrice}
              </span>
              {selectedVariant.mrp > selectedVariant.sellingPrice && (
                <span className="text-xs text-slate-400 line-through">
                  ₹{selectedVariant.mrp}
                </span>
              )}
            </div>
            <p className="text-[10px] font-medium text-emerald-700">
              {selectedVariant.stockCount > 0
                ? `${selectedVariant.stockCount} in stock`
                : "Out of stock"}
            </p>
          </div>

          {qty === 0 ? (
            <button
              type="button"
              onClick={() => addItem(tenantSlug, product, selectedVariant)}
              disabled={selectedVariant.stockCount <= 0}
              className="rounded-xl border-2 px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition-colors hover:text-white disabled:opacity-40"
              style={{
                borderColor: accentColor,
                color: accentColor,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = accentColor;
                e.currentTarget.style.color = "#ffffff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = accentColor;
              }}
            >
              Add
            </button>
          ) : (
            <div
              className="flex items-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => updateQty(tenantSlug, selectedVariant.id, -1)}
                className="px-2.5 py-1.5 hover:opacity-80"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[1.5rem] text-center text-xs font-bold">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => updateQty(tenantSlug, selectedVariant.id, 1)}
                className="px-2.5 py-1.5 hover:opacity-80"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
