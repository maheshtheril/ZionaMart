"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { CartItem, CustomerAddress, GroceryProduct, PackVariant } from "@/lib/types";

interface CartContextValue {
  isHydrated: boolean;
  getCart: (slug: string) => CartItem[];
  addItem: (slug: string, product: GroceryProduct, variant: PackVariant) => void;
  updateQty: (slug: string, variantId: string, delta: number) => void;
  replaceCart: (slug: string, items: CartItem[]) => void;
  clearCart: (slug: string) => void;
  getCartTotals: (slug: string) => {
    itemCount: number;
    mrpTotal: number;
    itemsTotal: number;
    totalSavings: number;
  };
  savedAddress: CustomerAddress | null;
  saveAddress: (address: CustomerAddress) => void;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  recentOrderIds: Record<string, string[]>;
  recordOrderId: (slug: string, orderId: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "zionamart_state_v1";

interface PersistedState {
  carts: Record<string, CartItem[]>;
  savedAddress: CustomerAddress | null;
  recentOrderIds: Record<string, string[]>;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>({
    carts: {},
    savedAddress: null,
    recentOrderIds: {},
  });
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState({
          carts: parsed.carts ?? {},
          savedAddress: parsed.savedAddress ?? null,
          recentOrderIds: parsed.recentOrderIds ?? {},
        });
      }
    } catch {
      // Ignore corrupt localStorage
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, isHydrated]);

  const getCart = (slug: string) => state.carts[slug] ?? [];

  const addItem = (
    slug: string,
    product: GroceryProduct,
    variant: PackVariant
  ) => {
    setState((prev) => {
      const current = prev.carts[slug] ?? [];
      const idx = current.findIndex((i) => i.variantId === variant.id);
      let next: CartItem[];

      if (idx >= 0) {
        next = current.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        next = [
          ...current,
          {
            productId: product.id,
            variantId: variant.id,
            name: product.name,
            brand: product.brand,
            category: product.category,
            variantLabel: variant.label,
            emoji: product.emoji,
            imageUrl: product.imageUrl,
            bgTint: product.bgTint,
            mrp: variant.mrp,
            sellingPrice: variant.sellingPrice,
            quantity: 1,
          },
        ];
      }

      return { ...prev, carts: { ...prev.carts, [slug]: next } };
    });
  };

  const updateQty = (slug: string, variantId: string, delta: number) => {
    setState((prev) => {
      const current = prev.carts[slug] ?? [];
      const next = current
        .map((item) =>
          item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0);
      return { ...prev, carts: { ...prev.carts, [slug]: next } };
    });
  };

  const replaceCart = (slug: string, items: CartItem[]) => {
    setState((prev) => ({
      ...prev,
      carts: { ...prev.carts, [slug]: items },
    }));
  };

  const clearCart = (slug: string) => {
    setState((prev) => ({
      ...prev,
      carts: { ...prev.carts, [slug]: [] },
    }));
  };

  const getCartTotals = (slug: string) => {
    const items = state.carts[slug] ?? [];
    let itemCount = 0;
    let mrpTotal = 0;
    let itemsTotal = 0;

    for (const item of items) {
      itemCount += item.quantity;
      mrpTotal += item.mrp * item.quantity;
      itemsTotal += item.sellingPrice * item.quantity;
    }

    return {
      itemCount,
      mrpTotal,
      itemsTotal,
      totalSavings: Math.max(0, mrpTotal - itemsTotal),
    };
  };

  const saveAddress = (address: CustomerAddress) => {
    setState((prev) => ({ ...prev, savedAddress: address }));
  };

  const recordOrderId = (slug: string, orderId: string) => {
    setState((prev) => {
      const existing = prev.recentOrderIds[slug] ?? [];
      const next = [orderId, ...existing.filter((id) => id !== orderId)].slice(
        0,
        20
      );
      return {
        ...prev,
        recentOrderIds: { ...prev.recentOrderIds, [slug]: next },
      };
    });
  };

  return (
    <CartContext.Provider
      value={{
        isHydrated,
        getCart,
        addItem,
        updateQty,
        replaceCart,
        clearCart,
        getCartTotals,
        savedAddress: state.savedAddress,
        saveAddress,
        isCartOpen,
        setCartOpen,
        recentOrderIds: state.recentOrderIds,
        recordOrderId,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
