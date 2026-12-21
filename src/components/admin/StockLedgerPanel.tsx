"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, History, Loader2, RefreshCw } from "lucide-react";
import { StockMovementRecord, StockMovementType } from "@/lib/types";

interface StockLedgerPanelProps {
  tenantSlug: string;
  onAuthExpired: () => void;
}

const TYPE_STYLES: Record<StockMovementType, string> = {
  PURCHASE_IN: "bg-emerald-100 text-emerald-800",
  ORDER_OUT: "bg-blue-100 text-blue-800",
  ORDER_CANCEL_IN: "bg-teal-100 text-teal-800",
  ADJUSTMENT_IN: "bg-lime-100 text-lime-800",
  ADJUSTMENT_OUT: "bg-amber-100 text-amber-800",
  WASTAGE_OUT: "bg-rose-100 text-rose-800",
  POS_SYNC: "bg-indigo-100 text-indigo-800",
};

export function StockLedgerPanel({
  tenantSlug,
  onAuthExpired,
}: StockLedgerPanelProps) {
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams({ limit: "100" });
      if (typeFilter) sp.set("type", typeFilter);
      const res = await fetch(
        `/api/stores/${tenantSlug}/admin/ledger?${sp.toString()}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to load stock ledger");
        return;
      }
      setMovements(data.movements);
    } catch {
      setError("Network error while loading stock ledger");
    } finally {
      setLoading(false);
    }
  }, [tenantSlug, typeFilter, onAuthExpired]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-lime-700" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Immutable Stock Audit Ledger
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="">All Movements</option>
            <option value="PURCHASE_IN">Purchase In</option>
            <option value="ORDER_OUT">Online Order Out</option>
            <option value="ORDER_CANCEL_IN">Order Cancelled Restock</option>
            <option value="ADJUSTMENT_IN">Manual Adjustment In</option>
            <option value="ADJUSTMENT_OUT">Manual Adjustment Out</option>
            <option value="WASTAGE_OUT">Damaged / Wastage Out</option>
            <option value="POS_SYNC">ZionaPOS Sync</option>
          </select>
          <button
            type="button"
            onClick={() => void loadLedger()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading stock movements...
          </div>
        ) : movements.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            No stock movements logged yet. Every purchase, order, cancellation, and adjustment appears here automatically.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date & Time</th>
                <th className="px-4 py-2.5">Product & Variant</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Delta</th>
                <th className="px-4 py-2.5">Before → After</th>
                <th className="px-4 py-2.5">Actor / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                    {new Date(m.createdAt).toLocaleString("en-IN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="px-4 py-2.5 font-bold text-slate-800">
                    {m.productName}{" "}
                    <span className="font-normal text-slate-500">
                      ({m.variantLabel})
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${TYPE_STYLES[m.type]}`}
                    >
                      {m.type}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-2.5 font-extrabold ${
                      m.quantityDelta > 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {m.quantityDelta > 0
                      ? `+${m.quantityDelta}`
                      : m.quantityDelta}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {m.previousStock} → <strong>{m.newStock}</strong>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    <span className="font-semibold text-slate-700">
                      {m.createdBy}
                    </span>
                    {m.notes ? ` • ${m.notes}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
