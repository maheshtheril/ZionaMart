"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { calculatePurchaseLineTotals } from "@/lib/inventory-rules";
import { roundMoney } from "@/lib/order-rules";
import {
  GroceryProduct,
  PurchaseInvoiceRecord,
  PurchasePaymentStatus,
  SupplierRecord,
} from "@/lib/types";

interface PurchasesPanelProps {
  tenantSlug: string;
  onPurchaseSaved: () => Promise<void>;
  onAuthExpired: () => void;
}

interface PurchaseLineDraft {
  variantId: string;
  quantity: number;
  costPrice: number;
  gstRate: number;
  newMrp: string;
  newSellingPrice: string;
}

export function PurchasesPanel({
  tenantSlug,
  onPurchaseSaved,
  onAuthExpired,
}: PurchasesPanelProps) {
  const [purchases, setPurchases] = useState<PurchaseInvoiceRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<GroceryProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [paymentStatus, setPaymentStatus] =
    useState<PurchasePaymentStatus>("PAID");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<PurchaseLineDraft[]>([
    {
      variantId: "",
      quantity: 10,
      costPrice: 0,
      gstRate: 5,
      newMrp: "",
      newSellingPrice: "",
    },
  ]);

  const variantOptions = useMemo(() => {
    const opts: {
      variantId: string;
      label: string;
      gstRate: number;
      costPrice: number;
      mrp: number;
      sellingPrice: number;
      stockCount: number;
    }[] = [];
    for (const p of catalogProducts) {
      for (const v of p.variants) {
        opts.push({
          variantId: v.id,
          label: `${p.name} — ${v.label} (Stock: ${v.stockCount})`,
          gstRate: p.gstRate,
          costPrice: v.costPrice ?? 0,
          mrp: v.mrp,
          sellingPrice: v.sellingPrice,
          stockCount: v.stockCount,
        });
      }
    }
    return opts;
  }, [catalogProducts]);

  const variantMap = useMemo(
    () => new Map(variantOptions.map((o) => [o.variantId, o])),
    [variantOptions]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [purRes, prodRes] = await Promise.all([
        fetch(`/api/stores/${tenantSlug}/admin/purchases`, { cache: "no-store" }),
        fetch(
          `/api/stores/${tenantSlug}/admin/products?status=all&pageSize=100`,
          { cache: "no-store" }
        ),
      ]);
      if (purRes.status === 401 || prodRes.status === 401) {
        onAuthExpired();
        return;
      }
      const purData = await purRes.json();
      const prodData = await prodRes.json();
      if (!purRes.ok || !purData.success) {
        setError(purData.error || "Failed to load purchases");
        return;
      }
      setPurchases(purData.purchases);
      setSuppliers(purData.suppliers);
      if (prodRes.ok && prodData.success) {
        setCatalogProducts(prodData.products);
      }
    } catch {
      setError("Network error loading purchase data");
    } finally {
      setLoading(false);
    }
  }, [tenantSlug, onAuthExpired]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const billTotals = useMemo(() => {
    let subtotal = 0;
    let gstTotal = 0;
    let grandTotal = 0;
    for (const l of lines) {
      if (!l.variantId) continue;
      const calc = calculatePurchaseLineTotals({
        quantity: l.quantity,
        costPrice: l.costPrice,
        gstRate: l.gstRate,
      });
      subtotal = roundMoney(subtotal + calc.taxableAmount);
      gstTotal = roundMoney(gstTotal + calc.gstAmount);
      grandTotal = roundMoney(grandTotal + calc.lineTotal);
    }
    return { subtotal, gstTotal, grandTotal };
  }, [lines]);

  const handleSubmitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = lines.filter((l) => l.variantId && l.quantity > 0);
    if (validLines.length === 0) {
      setError("Select at least one product variant with quantity > 0.");
      return;
    }

    setSaving(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/purchases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName,
          supplierPhone: supplierPhone.trim() || undefined,
          supplierGstin: supplierGstin.trim() || undefined,
          invoiceNumber,
          invoiceDate,
          paymentStatus,
          notes: notes.trim() || undefined,
          items: validLines.map((l) => ({
            variantId: l.variantId,
            quantity: Math.trunc(l.quantity),
            costPrice: Number(l.costPrice),
            gstRate: Number(l.gstRate),
            ...(l.newMrp.trim() ? { newMrp: Number(l.newMrp) } : {}),
            ...(l.newSellingPrice.trim()
              ? { newSellingPrice: Number(l.newSellingPrice) }
              : {}),
          })),
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to record purchase");
        return;
      }

      setBanner(
        `Purchase Bill ${data.purchase.invoiceNumber} saved (₹${data.purchase.grandTotal}). Stock incremented!`
      );
      setInvoiceNumber("");
      setNotes("");
      setLines([
        {
          variantId: "",
          quantity: 10,
          costPrice: 0,
          gstRate: 5,
          newMrp: "",
          newSellingPrice: "",
        },
      ]);
      await Promise.all([loadData(), onPurchaseSaved()]);
    } catch {
      setError("Network error saving purchase bill");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {banner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {banner}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Record GST Purchase Invoice */}
      <form
        onSubmit={handleSubmitPurchase}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Record Supplier Purchase / Stock-In (GST Bill)
            </h3>
            <p className="text-xs text-slate-500">
              Adds purchased quantities to live inventory, updates cost/selling prices, and logs to the Stock Ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Supplier Name *
            </label>
            <input
              required
              list="zm-suppliers-list"
              value={supplierName}
              onChange={(e) => {
                const val = e.target.value;
                setSupplierName(val);
                const match = suppliers.find(
                  (s) => s.name.toLowerCase() === val.toLowerCase()
                );
                if (match) {
                  setSupplierPhone(match.phone ?? "");
                  setSupplierGstin(match.gstin ?? "");
                }
              }}
              placeholder="e.g. Calicut Wholesale Traders"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
            />
            <datalist id="zm-suppliers-list">
              {suppliers.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Supplier GSTIN
            </label>
            <input
              value={supplierGstin}
              onChange={(e) => setSupplierGstin(e.target.value.toUpperCase())}
              placeholder="32AAAAA0000A1Z5"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase outline-none focus:border-lime-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Invoice No. *
            </label>
            <input
              required
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="INV-2026-001"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Invoice Date
            </label>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Payment Status
            </label>
            <select
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as PurchasePaymentStatus)
              }
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none focus:border-lime-600"
            >
              <option value="PAID">Paid</option>
              <option value="CREDIT">Supplier Credit</option>
              <option value="PARTIAL">Partially Paid</option>
            </select>
          </div>
        </div>

        {/* Line Items */}
        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Purchase Line Items
            </span>
            <button
              type="button"
              onClick={() =>
                setLines([
                  ...lines,
                  {
                    variantId: "",
                    quantity: 10,
                    costPrice: 0,
                    gstRate: 5,
                    newMrp: "",
                    newSellingPrice: "",
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-lime-700 shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>
          </div>

          {lines.map((line, idx) => {
            const calc = calculatePurchaseLineTotals({
              quantity: line.quantity,
              costPrice: line.costPrice,
              gstRate: line.gstRate,
            });
            return (
              <div
                key={idx}
                className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
              >
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[10px] font-bold text-slate-400">
                    Product & Pack Variant
                  </label>
                  <select
                    value={line.variantId}
                    onChange={(e) => {
                      const vid = e.target.value;
                      const picked = variantMap.get(vid);
                      const next = [...lines];
                      next[idx] = {
                        ...line,
                        variantId: vid,
                        costPrice: picked?.costPrice ?? line.costPrice,
                        gstRate: picked?.gstRate ?? line.gstRate,
                        newMrp: picked ? String(picked.mrp) : "",
                        newSellingPrice: picked ? String(picked.sellingPrice) : "",
                      };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  >
                    <option value="">Select item...</option>
                    {variantOptions.map((o) => (
                      <option key={o.variantId} value={o.variantId}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = {
                        ...line,
                        quantity: Math.max(1, Math.trunc(Number(e.target.value))),
                      };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400">
                    Unit Cost ₹ (Ex-GST)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.costPrice}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, costPrice: Number(e.target.value) };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400">
                    GST %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step="0.5"
                    value={line.gstRate}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, gstRate: Number(e.target.value) };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400">
                    New MRP
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.newMrp}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, newMrp: e.target.value };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400">
                    Sell ₹
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.newSellingPrice}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...line, newSellingPrice: e.target.value };
                      setLines(next);
                    }}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  />
                </div>
                <div className="col-span-2 flex items-end justify-between gap-2 sm:col-span-2">
                  <div>
                    <span className="block text-[10px] font-bold text-slate-400">
                      Line Total
                    </span>
                    <span className="text-xs font-extrabold text-slate-900">
                      ₹{calc.lineTotal.toFixed(2)}
                    </span>
                  </div>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLines(lines.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional purchase notes / transport details..."
            className="w-full max-w-md rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
          />

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right text-xs">
              <span className="text-slate-500">
                Subtotal: ₹{billTotals.subtotal.toFixed(2)} • GST: ₹
                {billTotals.gstTotal.toFixed(2)}
              </span>
              <p className="text-sm font-black text-slate-900">
                Grand Total: ₹{billTotals.grandTotal.toFixed(2)}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-lime-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Purchase & Add Stock
            </button>
          </div>
        </div>
      </form>

      {/* Purchase History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Receipt className="h-4 w-4 text-lime-700" />
          Recent Purchase Invoices ({purchases.length})
        </h3>

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500">Loading...</p>
        ) : purchases.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No purchase bills recorded yet. Use the form above when stock arrives from a supplier.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {purchases.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      Bill #{p.invoiceNumber} — {p.supplierName}
                      {p.supplierGstin ? ` (GSTIN: ${p.supplierGstin})` : ""}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(p.invoiceDate).toLocaleDateString("en-IN")} •{" "}
                      {p.items.length} item(s)
                      {p.notes ? ` • ${p.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        p.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-800"
                          : p.paymentStatus === "CREDIT"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {p.paymentStatus}
                    </span>
                    <span className="text-sm font-black text-slate-900">
                      ₹{p.grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="mt-2 grid gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
                  {p.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between rounded-lg bg-white px-2.5 py-1"
                    >
                      <span>
                        +{item.quantity} × {item.productName} ({item.variantLabel})
                      </span>
                      <span className="font-bold">
                        ₹{item.costPrice} + {item.gstRate}% = ₹{item.lineTotal}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
