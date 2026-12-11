"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { StoreTenant } from "@/lib/types";
import { useCart } from "./CartContext";

interface CartDrawerProps {
  tenant: StoreTenant;
}

export function CartDrawer({ tenant }: CartDrawerProps) {
  const {
    isCartOpen,
    setCartOpen,
    getCart,
    updateQty,
    clearCart,
    getCartTotals,
  } = useCart();

  if (!isCartOpen) return null;

  const items = getCart(tenant.slug);
  const { itemCount, itemsTotal, totalSavings } = getCartTotals(tenant.slug);
  const remainingForFreeDelivery = Math.max(
    0,
    tenant.freeDeliveryAbove - itemsTotal
  );
  const progressPct = Math.min(
    100,
    Math.round((itemsTotal / tenant.freeDeliveryAbove) * 100)
  );
  const belowMinOrder = itemsTotal > 0 && itemsTotal < tenant.minOrderAmount;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      {/* Drawer panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: tenant.accentColor }}
            >
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Your Basket ({itemCount} {itemCount === 1 ? "item" : "items"})
              </h2>
              <p className="text-[11px] text-slate-500">{tenant.businessName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => clearCart(tenant.slug)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
            <button
              type="button"
              aria-label="Close basket"
              onClick={() => setCartOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Free delivery & savings banner */}
        {items.length > 0 && (
          <div className="border-b border-slate-100 bg-lime-50/70 px-4 py-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              {remainingForFreeDelivery > 0 ? (
                <span>
                  Add <strong className="text-lime-800">₹{remainingForFreeDelivery}</strong> more for{" "}
                  <span className="text-emerald-700">FREE delivery</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-emerald-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Unlocked FREE doorstep delivery!
                </span>
              )}
              <span>{progressPct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: tenant.accentColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-4xl">
                🧺
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-800">
                Your basket is empty
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Add fresh groceries, staples, or dairy from {tenant.businessName} for{" "}
                {tenant.expressMinutes}-minute delivery.
              </p>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="mt-5 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm"
                style={{ backgroundColor: tenant.accentColor }}
              >
                Start Shopping
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-2.5"
                >
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl text-2xl"
                    style={{ backgroundColor: item.imageUrl ? "#ffffff" : item.bgTint }}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      item.emoji
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-800">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.variantLabel}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900">
                        ₹{item.sellingPrice * item.quantity}
                      </span>
                      {item.mrp > item.sellingPrice && (
                        <span className="text-[11px] text-slate-400 line-through">
                          ₹{item.mrp * item.quantity}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center rounded-lg text-white"
                    style={{ backgroundColor: tenant.accentColor }}
                  >
                    <button
                      type="button"
                      onClick={() => updateQty(tenant.slug, item.variantId, -1)}
                      className="px-2 py-1 hover:opacity-80"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[1.25rem] text-center text-xs font-bold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(tenant.slug, item.variantId, 1)}
                      className="px-2 py-1 hover:opacity-80"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-4">
            {totalSavings > 0 && (
              <div className="mb-2.5 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                <span>Total MRP Savings</span>
                <span>− ₹{totalSavings}</span>
              </div>
            )}

            <div className="mb-3 flex items-center justify-between text-sm font-bold text-slate-900">
              <span>Basket Subtotal</span>
              <span>₹{itemsTotal}</span>
            </div>

            {belowMinOrder ? (
              <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-center text-xs font-semibold text-amber-800">
                Add ₹{tenant.minOrderAmount - itemsTotal} more (Min. order ₹
                {tenant.minOrderAmount})
              </div>
            ) : (
              <Link
                href={`/${tenant.slug}/checkout`}
                onClick={() => setCartOpen(false)}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95"
                style={{ backgroundColor: tenant.accentColor }}
              >
                <span>Proceed to Checkout</span>
                <span className="inline-flex items-center gap-1">
                  ₹{itemsTotal}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
