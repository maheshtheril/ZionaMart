"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Loader2,
  Save,
} from "lucide-react";
import { StoreTenant } from "@/lib/types";

interface StoreSettingsPanelProps {
  tenant: StoreTenant;
  zionaPosSyncConfigured: boolean;
  onTenantUpdated: (tenant: StoreTenant) => void;
  onAuthExpired: () => void;
}

export function StoreSettingsPanel({
  tenant,
  zionaPosSyncConfigured,
  onTenantUpdated,
  onAuthExpired,
}: StoreSettingsPanelProps) {
  const [businessName, setBusinessName] = useState(tenant.businessName);
  const [tagline, setTagline] = useState(tenant.tagline);
  const [phone, setPhone] = useState(tenant.phone);
  const [whatsappNumber, setWhatsappNumber] = useState(tenant.whatsappNumber);
  const [upiId, setUpiId] = useState(tenant.upiId);
  const [address, setAddress] = useState(tenant.address);
  const [areaLabel, setAreaLabel] = useState(tenant.areaLabel);
  const [city, setCity] = useState(tenant.city);
  const [expressMinutes, setExpressMinutes] = useState(tenant.expressMinutes);
  const [deliveryFee, setDeliveryFee] = useState(tenant.deliveryFee);
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState(
    tenant.freeDeliveryAbove
  );
  const [minOrderAmount, setMinOrderAmount] = useState(tenant.minOrderAmount);
  const [pincodesText, setPincodesText] = useState(
    tenant.serviceablePincodes.join(", ")
  );
  const [supportsKhata, setSupportsKhata] = useState(tenant.supportsKhata);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setBanner(null);

    const serviceablePincodes = pincodesText
      .split(/[\s,]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    try {
      const res = await fetch(`/api/stores/${tenant.slug}/admin/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          tagline,
          phone,
          whatsappNumber,
          upiId,
          address,
          areaLabel,
          city,
          expressMinutes: Number(expressMinutes),
          deliveryFee: Number(deliveryFee),
          freeDeliveryAbove: Number(freeDeliveryAbove),
          minOrderAmount: Number(minOrderAmount),
          serviceablePincodes,
          supportsKhata,
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to update store settings");
        return;
      }
      onTenantUpdated(data.tenant);
      setBanner("Store settings saved and live storefront cache refreshed.");
    } catch {
      setError("Network error saving store settings");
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

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <h3 className="text-sm font-extrabold text-slate-900">
          Store Profile, Delivery & Payment Fallback Settings
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Storefront Name
            </label>
            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Tagline
            </label>
            <input
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Customer Support Phone
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              WhatsApp Number (with 91)
            </label>
            <input
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Fallback UPI ID
            </label>
            <input
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Area Label
            </label>
            <input
              required
              value={areaLabel}
              onChange={(e) => setAreaLabel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              City
            </label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Full Address
            </label>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Express Minutes
            </label>
            <input
              type="number"
              min={5}
              max={240}
              value={expressMinutes}
              onChange={(e) => setExpressMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Delivery Fee (₹)
            </label>
            <input
              type="number"
              min={0}
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Free Delivery Above (₹)
            </label>
            <input
              type="number"
              min={0}
              value={freeDeliveryAbove}
              onChange={(e) => setFreeDeliveryAbove(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Min Order Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Serviceable 6-Digit Pincodes (comma separated)
            </label>
            <input
              required
              value={pincodesText}
              onChange={(e) => setPincodesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={supportsKhata}
              onChange={(e) => setSupportsKhata(e.target.checked)}
            />
            Enable Monthly Khata Credit Checkout
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-lime-800 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Store Settings
          </button>
        </div>
      </form>

      {/* ZionaPOS Sync API Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-extrabold text-slate-900">
              ZionaPOS Machine-to-Machine Sync API
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              zionaPosSyncConfigured
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {zionaPosSyncConfigured
              ? "ZIONAPOS_SYNC_SECRET Configured"
              : "Set ZIONAPOS_SYNC_SECRET (16+ chars) in Vercel"}
          </span>
        </div>

        <p className="mt-2 text-xs text-slate-600">
          Connect your billing software (<code>ZionaPOS</code>) to push real stock & price updates and pull online orders automatically using <code>Authorization: Bearer &lt;ZIONAPOS_SYNC_SECRET&gt;</code>:
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <p className="font-extrabold text-slate-800">
              Push Products & Stock → ZionaMart
            </p>
            <code className="mt-1 block text-[11px] text-indigo-700">
              POST /api/integrations/zionapos/sync
            </code>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <p className="font-extrabold text-slate-800">
              Pull Online Orders → ZionaPOS
            </p>
            <code className="mt-1 block text-[11px] text-indigo-700">
              GET /api/integrations/zionapos/sync?slug={tenant.slug}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
