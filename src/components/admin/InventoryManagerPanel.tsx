"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  PackagePlus,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { compressProductImageFile } from "@/lib/image-compress";
import { GROCERY_CATEGORIES } from "@/lib/mock-stores";
import { AdminOverviewStats, GroceryProduct } from "@/lib/types";

interface InventoryManagerPanelProps {
  tenantSlug: string;
  stats: AdminOverviewStats | null;
  onRefreshOverview: () => Promise<void>;
  onAuthExpired: () => void;
}

interface VariantDraft {
  id?: string;
  label: string;
  quantityMultiplier: number;
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  stockCount: number;
  lowStockThreshold: number;
}

interface ProductFormState {
  id?: string;
  name: string;
  brand: string;
  category: string;
  barcode: string;
  hsnCode: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  gstRate: number;
  isFeatured: boolean;
  isOrganic: boolean;
  isActive: boolean;
  imageUrl: string;
  variants: VariantDraft[];
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  brand: "",
  category: "Staples, Rice & Dal",
  barcode: "",
  hsnCode: "0000",
  baseUnit: "PCS",
  gstRate: 5,
  isFeatured: false,
  isOrganic: false,
  isActive: true,
  imageUrl: "",
  variants: [
    {
      label: "1 Pack",
      quantityMultiplier: 1,
      costPrice: 0,
      mrp: 100,
      sellingPrice: 95,
      stockCount: 0,
      lowStockThreshold: 5,
    },
  ],
};

const CSV_TEMPLATE = [
  "name,brand,category,variantLabel,quantityMultiplier,baseUnit,costPrice,mrp,sellingPrice,stockCount,gstRate,hsnCode,barcode,lowStockThreshold,isOrganic,isFeatured,imageUrl",
  'Matta Rice Palakkadan,Nirapara,"Staples, Rice & Dal",5 kg Bag,5,KG,260,340,310,25,5,1006,8901234567890,5,false,true,',
  'Fresh Farm Cow Milk,Milma,Dairy & Bakery,500 ml,0.5,LTR,24,28,27,60,0,0401,8901234567891,10,false,true,',
].join("\n");

export function InventoryManagerPanel({
  tenantSlug,
  stats,
  onRefreshOverview,
  onAuthExpired,
}: InventoryManagerPanelProps) {
  const [products, setProducts] = useState<GroceryProduct[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived" | "all">("active");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [page, setPage] = useState(1);

  const [showProductModal, setShowProductModal] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const [barcodeHint, setBarcodeHint] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageHint, setImageHint] = useState<string | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<{
    productName: string;
    variantId: string;
    variantLabel: string;
    currentStock: number;
  } | null>(null);
  const [adjustMode, setAdjustMode] = useState<"DELTA" | "SET">("DELTA");
  const [adjustType, setAdjustType] = useState<
    "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "WASTAGE_OUT"
  >("ADJUSTMENT_IN");
  const [adjustValue, setAdjustValue] = useState<number>(1);
  const [adjustNotes, setAdjustNotes] = useState<string>("");
  const [adjustSaving, setAdjustSaving] = useState(false);

  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvImporting, setCsvImporting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams({
        status: statusFilter,
        stockFilter,
        page: String(page),
        pageSize: "30",
      });
      if (q.trim()) sp.set("q", q.trim());
      if (categoryFilter !== "All") sp.set("category", categoryFilter);

      const res = await fetch(
        `/api/stores/${tenantSlug}/admin/products?${sp.toString()}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to load products");
        return;
      }
      setProducts(data.products);
      setTotalCount(data.totalCount);
    } catch {
      setError("Network error while loading inventory");
    } finally {
      setLoading(false);
    }
  }, [tenantSlug, statusFilter, stockFilter, categoryFilter, page, q, onAuthExpired]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProducts();
    }, 180);
    return () => clearTimeout(t);
  }, [loadProducts]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setBarcodeHint(null);
    setImageHint(null);
    setShowProductModal(true);
  };

  const openEditModal = (p: GroceryProduct) => {
    setBarcodeHint(null);
    setImageHint(null);
    setForm({
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      barcode: p.barcode ?? "",
      hsnCode: p.hsnCode,
      baseUnit: p.baseUnit,
      gstRate: p.gstRate,
      isFeatured: Boolean(p.isFeatured),
      isOrganic: Boolean(p.isOrganic),
      isActive: p.isActive ?? true,
      imageUrl: p.imageUrl ?? "",
      variants: p.variants.map((v) => ({
        id: v.id,
        label: v.label,
        quantityMultiplier: v.quantityMultiplier,
        costPrice: v.costPrice ?? 0,
        mrp: v.mrp,
        sellingPrice: v.sellingPrice,
        stockCount: v.stockCount,
        lowStockThreshold: v.lowStockThreshold ?? 5,
      })),
    });
    setShowProductModal(true);
  };

  const handleBarcodeLookup = async () => {
    const code = form.barcode.trim();
    if (code.length < 4) {
      setBarcodeHint("Enter or scan a barcode (4+ digits) first.");
      return;
    }
    setBarcodeBusy(true);
    setBarcodeHint(null);
    try {
      const res = await fetch(
        `/api/stores/${tenantSlug}/admin/barcode-lookup?code=${encodeURIComponent(code)}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBarcodeHint(data.error || "Barcode lookup failed.");
        return;
      }
      const r = data.result;
      if (!r?.found) {
        setBarcodeHint(
          "Not found in barcode databases — enter details manually or snap/upload a photo."
        );
        return;
      }
      setForm((prev) => ({
        ...prev,
        name: prev.name.trim() ? prev.name : r.name ?? prev.name,
        brand: prev.brand.trim() ? prev.brand : r.brand ?? prev.brand,
        category: r.category ?? prev.category,
        baseUnit: r.baseUnit ?? prev.baseUnit,
        isOrganic: Boolean(r.isOrganic ?? prev.isOrganic),
        imageUrl: r.imageUrl ?? prev.imageUrl,
        variants:
          !prev.id && prev.variants.length === 1 && prev.variants[0].label === "1 Pack"
            ? [
                {
                  ...prev.variants[0],
                  label: r.variantLabel ?? prev.variants[0].label,
                  quantityMultiplier:
                    r.quantityMultiplier ?? prev.variants[0].quantityMultiplier,
                },
              ]
            : prev.variants,
      }));
      setBarcodeHint(
        `Matched via ${
          r.source === "local_catalog"
            ? "Store Catalog"
            : r.source === "openbeautyfacts"
            ? "OpenBeautyFacts"
            : "OpenFoodFacts"
        }${r.imageUrl ? " (photo loaded)" : ""}.`
      );
    } catch {
      setBarcodeHint("Network error during barcode lookup.");
    } finally {
      setBarcodeBusy(false);
    }
  };

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setImageUploading(true);
    setImageHint(null);
    try {
      const compressed = await compressProductImageFile(file);
      const fd = new FormData();
      fd.append("file", compressed, "product.webp");
      const res = await fetch(`/api/stores/${tenantSlug}/admin/images`, {
        method: "POST",
        body: fd,
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        setImageHint(data.error || "Photo upload failed.");
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      setImageHint(
        `Photo uploaded (${Math.max(1, Math.round(data.sizeBytes / 1024))} KB optimized).`
      );
    } catch (err) {
      setImageHint(err instanceof Error ? err.message : "Unable to process image.");
    } finally {
      setImageUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          barcode: form.barcode.trim() || undefined,
          imageUrl: form.imageUrl.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Unable to save product");
        return;
      }
      setShowProductModal(false);
      setBanner(`Saved "${data.product.name}" to catalog.`);
      await Promise.all([loadProducts(), onRefreshOverview()]);
    } catch {
      setError("Network error while saving product");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleArchive = async (product: GroceryProduct) => {
    const nextAction = product.isActive === false ? "ACTIVATE" : "ARCHIVE";
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/products/bulk`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction, productIds: [product.id] }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to update product status");
        return;
      }
      setBanner(
        nextAction === "ACTIVATE"
          ? `Activated "${product.name}" on storefront.`
          : `Archived "${product.name}" from storefront.`
      );
      await Promise.all([loadProducts(), onRefreshOverview()]);
    } catch {
      setError("Network error updating product status");
    }
  };

  const handleArchiveAllDemo = async () => {
    if (
      !window.confirm(
        "Hide all remaining imported/demo items so customers only see products you added or synced?"
      )
    ) {
      return;
    }
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/products/bulk`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ARCHIVE_IMPORTED" }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to archive imported items");
        return;
      }
      setBanner(`Archived ${data.updatedCount} imported/demo products.`);
      await Promise.all([loadProducts(), onRefreshOverview()]);
    } catch {
      setError("Network error archiving demo products");
    }
  };

  const handleStockAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjustSaving(true);
    setError(null);
    setBanner(null);

    const signedValue =
      adjustMode === "DELTA" && adjustType !== "ADJUSTMENT_IN"
        ? -Math.abs(adjustValue)
        : adjustMode === "DELTA"
        ? Math.abs(adjustValue)
        : adjustValue;

    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/stock/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: adjustTarget.variantId,
          mode: adjustMode,
          value: signedValue,
          type: adjustType,
          notes: adjustNotes.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to adjust stock");
        return;
      }
      setBanner(
        `Stock updated for ${adjustTarget.productName} (${adjustTarget.variantLabel}): ${data.previousStock} → ${data.newStock}`
      );
      setAdjustTarget(null);
      setAdjustNotes("");
      await Promise.all([loadProducts(), onRefreshOverview()]);
    } catch {
      setError("Network error adjusting stock");
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvImporting(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/stores/${tenantSlug}/admin/products/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "CSV import failed");
        return;
      }
      setShowCsvModal(false);
      setCsvText("");
      setBanner(
        `Imported ${data.importedProducts} products (${data.importedVariants} variants). Skipped: ${data.skippedRows}.`
      );
      setStatusFilter("active");
      await Promise.all([loadProducts(), onRefreshOverview()]);
    } catch {
      setError("Network error importing CSV");
    } finally {
      setCsvImporting(false);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zionamart-catalog-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / 30));

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Live Products
            </p>
            <p className="mt-1 text-2xl font-black text-lime-700">
              {stats.activeProducts}
            </p>
            <p className="text-[11px] text-slate-500">
              {stats.archivedProducts} archived
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Stock Units
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {stats.totalStockUnits}
            </p>
            <p className="text-[11px] text-slate-500">Active packs on hand</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-amber-700">
              Low Stock
            </p>
            <p className="mt-1 text-2xl font-black text-amber-700">
              {stats.lowStockVariants}
            </p>
            <p className="text-[11px] text-amber-700/80">≤ threshold</p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-rose-700">
              Out of Stock
            </p>
            <p className="mt-1 text-2xl font-black text-rose-700">
              {stats.outOfStockVariants}
            </p>
            <p className="text-[11px] text-rose-700/80">Needs purchase/restock</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Cost Valuation
            </p>
            <p className="mt-1 text-xl font-black text-slate-900">
              ₹{stats.costInventoryValue.toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-slate-500">Landing stock cost</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Retail Value
            </p>
            <p className="mt-1 text-xl font-black text-emerald-700">
              ₹{stats.retailInventoryValue.toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-slate-500">
              30d Purchases: ₹{stats.recentPurchaseSpend30d.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      )}

      {/* Action & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-lime-800"
            >
              <PackagePlus className="h-4 w-4" />
              Add Product
            </button>
            <button
              type="button"
              onClick={() => setShowCsvModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-lime-700" />
              Bulk CSV Import
            </button>
            <button
              type="button"
              onClick={handleArchiveAllDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
            >
              <Archive className="h-3.5 w-3.5" />
              Archive Imported Demo Items
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadProducts()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, brand, barcode..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-lime-600 focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "active" | "archived" | "all");
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-lime-600"
          >
            <option value="active">Status: Active on Storefront</option>
            <option value="archived">Status: Archived / Hidden</option>
            <option value="all">Status: All Products</option>
          </select>
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value as "all" | "low" | "out");
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-lime-600"
          >
            <option value="all">Stock: All Levels</option>
            <option value="low">Stock: Low Stock (≤ 5)</option>
            <option value="out">Stock: Out of Stock (0)</option>
          </select>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {GROCERY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoryFilter(cat);
                setPage(1);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                categoryFilter === cat
                  ? "bg-lime-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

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

      {/* Product List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading catalog...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            No products match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click <strong>Add Product</strong> or <strong>Bulk CSV Import</strong> to add your real shop inventory, or switch Status to <em>Archived / Hidden</em>.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => (
            <div
              key={product.id}
              className={`rounded-2xl border bg-white p-4 shadow-2xs ${
                product.isActive === false
                  ? "border-slate-200 bg-slate-50/70 opacity-85"
                  : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 text-xl"
                    style={{ backgroundColor: product.bgTint }}
                  >
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      product.emoji
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {product.name}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          product.isActive === false
                            ? "bg-slate-200 text-slate-700"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {product.isActive === false ? "ARCHIVED" : "LIVE"}
                      </span>
                      {product.zionaPosProductId && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          ZionaPOS
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {product.brand} • {product.category} • HSN {product.hsnCode} •
                      GST {product.gstRate}%
                      {product.barcode ? ` • Barcode: ${product.barcode}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleArchive(product)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      product.isActive === false
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {product.isActive === false ? "Activate" : "Archive"}
                  </button>
                </div>
              </div>

              {/* Variant Rows */}
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                      <th className="py-1.5 pr-3">Pack</th>
                      <th className="py-1.5 pr-3">Cost</th>
                      <th className="py-1.5 pr-3">MRP</th>
                      <th className="py-1.5 pr-3">Selling</th>
                      <th className="py-1.5 pr-3">Margin</th>
                      <th className="py-1.5 pr-3">Stock</th>
                      <th className="py-1.5 text-right">Stock Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {product.variants.map((v) => {
                      const cost = v.costPrice ?? 0;
                      const margin =
                        cost > 0 && v.sellingPrice > 0
                          ? Math.round(((v.sellingPrice - cost) / v.sellingPrice) * 100)
                          : null;
                      const threshold = v.lowStockThreshold ?? 5;
                      const stockTone =
                        v.stockCount === 0
                          ? "bg-rose-100 text-rose-800"
                          : v.stockCount <= threshold
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800";

                      return (
                        <tr key={v.id}>
                          <td className="py-2 pr-3 font-bold text-slate-800">
                            {v.label}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            ₹{cost.toFixed(2)}
                          </td>
                          <td className="py-2 pr-3 text-slate-500 line-through">
                            ₹{v.mrp}
                          </td>
                          <td className="py-2 pr-3 font-extrabold text-slate-900">
                            ₹{v.sellingPrice}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {margin !== null ? `${margin}%` : "—"}
                          </td>
                          <td className="py-2 pr-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${stockTone}`}
                            >
                              {v.stockCount} in stock
                            </span>
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustTarget({
                                  productName: product.name,
                                  variantId: v.id,
                                  variantLabel: v.label,
                                  currentStock: v.stockCount,
                                });
                                setAdjustMode("DELTA");
                                setAdjustType("ADJUSTMENT_IN");
                                setAdjustValue(10);
                                setAdjustNotes("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                              Adjust Stock
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
              <span className="text-slate-500">
                Page {page} of {totalPages} ({totalCount} items)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-bold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-bold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {form.id ? "Edit Product & Variants" : "Add New Store Product"}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Product Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Brand *
                  </label>
                  <input
                    required
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
                  >
                    {GROCERY_CATEGORIES.filter((c) => c !== "All").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500">
                      Unit
                    </label>
                    <select
                      value={form.baseUnit}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          baseUnit: e.target.value as ProductFormState["baseUnit"],
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                    >
                      <option value="PCS">PCS</option>
                      <option value="KG">KG</option>
                      <option value="LTR">LTR</option>
                      <option value="PKT">PKT</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500">
                      GST %
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={28}
                      step="0.5"
                      value={form.gstRate}
                      onChange={(e) =>
                        setForm({ ...form, gstRate: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500">
                      HSN
                    </label>
                    <input
                      value={form.hsnCode}
                      onChange={(e) =>
                        setForm({ ...form, hsnCode: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Barcode / EAN (Auto-fill Product &amp; Image)
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                      placeholder="Scan or type 890... barcode"
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-lime-600"
                    />
                    <button
                      type="button"
                      disabled={barcodeBusy}
                      onClick={() => void handleBarcodeLookup()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-lime-300 bg-lime-50 px-3 py-2 text-xs font-extrabold text-lime-800 hover:bg-lime-100 disabled:opacity-50"
                    >
                      {barcodeBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ScanBarcode className="h-3.5 w-3.5" />
                      )}
                      Lookup Barcode
                    </button>
                  </div>
                  {barcodeHint && (
                    <p className="mt-1 text-[11px] font-semibold text-slate-600">
                      {barcodeHint}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Product Photo (Upload, Camera, Barcode Auto-Fill, or URL)
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-2xl">
                      {form.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={form.imageUrl}
                          alt={form.name || "Preview"}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        "🛒"
                      )}
                    </div>
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800">
                        {imageUploading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={imageUploading}
                          onChange={(e) => {
                            void handlePhotoUpload(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
                        <Camera className="h-3.5 w-3.5" />
                        Take Photo
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          disabled={imageUploading}
                          onChange={(e) => {
                            void handlePhotoUpload(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {form.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm({ ...form, imageUrl: "" });
                            setImageHint(null);
                          }}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="Auto-filled on upload or barcode lookup (or paste https://... URL)"
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-lime-600"
                  />
                  {imageHint && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                      {imageHint}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm({ ...form, isActive: e.target.checked })
                    }
                  />
                  Live on Storefront
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) =>
                      setForm({ ...form, isFeatured: e.target.checked })
                    }
                  />
                  Featured
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isOrganic}
                    onChange={(e) =>
                      setForm({ ...form, isOrganic: e.target.checked })
                    }
                  />
                  Organic
                </label>
              </div>

              {/* Variants */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-800">
                    Pack Variants & Stock
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        variants: [
                          ...form.variants,
                          {
                            label: "1 Unit",
                            quantityMultiplier: 1,
                            costPrice: 0,
                            mrp: 100,
                            sellingPrice: 95,
                            stockCount: 0,
                            lowStockThreshold: 5,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-lime-700 shadow-2xs"
                  >
                    <Plus className="h-3 w-3" />
                    Add Pack
                  </button>
                </div>

                {form.variants.map((v, idx) => (
                  <div
                    key={v.id ?? idx}
                    className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:grid-cols-7"
                  >
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400">
                        Pack Label
                      </label>
                      <input
                        required
                        value={v.label}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, label: e.target.value };
                          setForm({ ...form, variants: next });
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400">
                        Cost ₹
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={v.costPrice}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = {
                            ...v,
                            costPrice: Number(e.target.value),
                          };
                          setForm({ ...form, variants: next });
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400">
                        MRP ₹
                      </label>
                      <input
                        type="number"
                        required
                        min={0.01}
                        step="0.01"
                        value={v.mrp}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, mrp: Number(e.target.value) };
                          setForm({ ...form, variants: next });
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400">
                        Sell ₹
                      </label>
                      <input
                        type="number"
                        required
                        min={0.01}
                        step="0.01"
                        value={v.sellingPrice}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = {
                            ...v,
                            sellingPrice: Number(e.target.value),
                          };
                          setForm({ ...form, variants: next });
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400">
                        Stock
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={v.stockCount}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = {
                            ...v,
                            stockCount: Math.trunc(Number(e.target.value)),
                          };
                          setForm({ ...form, variants: next });
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                    </div>
                    <div className="flex items-end justify-between gap-1">
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-400">
                          Low Alert
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={v.lowStockThreshold}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = {
                              ...v,
                              lowStockThreshold: Math.trunc(Number(e.target.value)),
                            };
                            setForm({ ...form, variants: next });
                          }}
                          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                      </div>
                      {form.variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              variants: form.variants.filter((_, i) => i !== idx),
                            })
                          }
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-lime-800 disabled:opacity-50"
                >
                  {savingProduct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Adjust Stock — {adjustTarget.productName}
                </h3>
                <p className="text-xs text-slate-500">
                  {adjustTarget.variantLabel} • Current Stock:{" "}
                  <strong>{adjustTarget.currentStock}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleStockAdjustSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Mode
                  </label>
                  <select
                    value={adjustMode}
                    onChange={(e) =>
                      setAdjustMode(e.target.value as "DELTA" | "SET")
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="DELTA">Add / Subtract (+/-)</option>
                    <option value="SET">Set Exact Count (=)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Reason Type
                  </label>
                  <select
                    value={adjustType}
                    onChange={(e) =>
                      setAdjustType(
                        e.target.value as
                          | "ADJUSTMENT_IN"
                          | "ADJUSTMENT_OUT"
                          | "WASTAGE_OUT"
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="ADJUSTMENT_IN">Stock Found / Add (+)</option>
                    <option value="ADJUSTMENT_OUT">Manual Deduction (-)</option>
                    <option value="WASTAGE_OUT">Damaged / Expired (-)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  {adjustMode === "SET" ? "New Exact Stock Count" : "Quantity"}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={adjustValue}
                  onChange={(e) => setAdjustValue(Math.trunc(Number(e.target.value)))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  Audit Note
                </label>
                <input
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="e.g. Physical count audit / damaged pack"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-lime-800"
                >
                  {adjustSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Bulk Import Catalog via CSV
              </h3>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleImportCsv} className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <span>
                  Upload a <code>.csv</code> file or paste rows below. Matching barcodes/names update cleanly.
                </span>
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-bold text-lime-700 shadow-2xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Template
                </button>
              </div>

              <input
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setCsvText(await file.text());
                  }
                }}
                className="block w-full text-xs text-slate-600"
              />

              <textarea
                rows={8}
                required
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={CSV_TEMPLATE}
                className="w-full rounded-xl border border-slate-200 p-3 font-mono text-[11px] outline-none focus:border-lime-600"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={csvImporting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-lime-800"
                >
                  {csvImporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Import Products
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
