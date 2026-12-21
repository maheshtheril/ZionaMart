import { roundMoney } from "./order-rules";

export interface PurchaseLineCalculationInput {
  quantity: number;
  costPrice: number;
  gstRate: number;
}

export interface PurchaseLineCalculationResult {
  taxableAmount: number;
  gstAmount: number;
  lineTotal: number;
}

export function calculatePurchaseLineTotals(
  input: PurchaseLineCalculationInput
): PurchaseLineCalculationResult {
  const qty = Math.max(0, Math.trunc(input.quantity));
  const unitCost = Math.max(0, input.costPrice);
  const gstRate = Math.max(0, Math.min(28, input.gstRate));
  const taxableAmount = roundMoney(qty * unitCost);
  const gstAmount = roundMoney((taxableAmount * gstRate) / 100);
  const lineTotal = roundMoney(taxableAmount + gstAmount);
  return { taxableAmount, gstAmount, lineTotal };
}

export function computeProductTotalBaseStock(
  variants: { stockCount: number; quantityMultiplier: number }[]
): number {
  const sum = variants.reduce(
    (acc, v) => acc + Math.max(0, v.stockCount) * Math.max(0.01, v.quantityMultiplier),
    0
  );
  return Math.round(sum * 100) / 100;
}

export interface ParsedCatalogCsvRow {
  name: string;
  brand: string;
  category: string;
  barcode?: string;
  hsnCode: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  gstRate: number;
  variantLabel: string;
  quantityMultiplier: number;
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  stockCount: number;
  lowStockThreshold: number;
  isOrganic: boolean;
  isFeatured: boolean;
  imageUrl?: string;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses CSV text into catalog rows for bulk import.
 * Expected headers:
 * name,brand,category,variantLabel,quantityMultiplier,baseUnit,costPrice,mrp,sellingPrice,stockCount,gstRate,hsnCode,barcode,lowStockThreshold,isOrganic,isFeatured,imageUrl
 */
export function parseCatalogCsv(csvText: string): {
  rows: ParsedCatalogCsvRow[];
  errors: string[];
} {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      rows: [],
      errors: ["CSV must contain a header row and at least one product row."],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key.toLowerCase());

  if (idx("name") === -1 || idx("mrp") === -1 || idx("sellingprice") === -1) {
    return {
      rows: [],
      errors: ["CSV headers must include at least: name, mrp, sellingPrice."],
    };
  }

  const rows: ParsedCatalogCsvRow[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r += 1) {
    const cols = splitCsvLine(lines[r]);
    const get = (key: string) => {
      const i = idx(key);
      return i >= 0 ? (cols[i] ?? "").trim() : "";
    };

    const name = get("name");
    const mrp = Number(get("mrp"));
    const sellingPrice = Number(get("sellingPrice"));

    if (!name || !Number.isFinite(mrp) || mrp <= 0 || !Number.isFinite(sellingPrice) || sellingPrice <= 0) {
      errors.push(`Row ${r + 1}: Invalid name, MRP, or sellingPrice.`);
      continue;
    }
    if (sellingPrice > mrp) {
      errors.push(`Row ${r + 1} (${name}): sellingPrice (${sellingPrice}) cannot exceed MRP (${mrp}).`);
      continue;
    }

    const rawUnit = get("baseUnit").toUpperCase();
    const baseUnit: "KG" | "PCS" | "LTR" | "PKT" =
      rawUnit === "KG" || rawUnit === "LTR" || rawUnit === "PKT" ? rawUnit : "PCS";

    const costPrice = Math.max(0, Number(get("costPrice") || "0") || 0);
    const gstRate = Math.max(0, Math.min(28, Number(get("gstRate") || "5") || 0));
    const stockCount = Math.max(0, Math.trunc(Number(get("stockCount") || "0") || 0));
    const lowStockThreshold = Math.max(0, Math.trunc(Number(get("lowStockThreshold") || "5") || 5));
    const quantityMultiplier = Math.max(0.01, Number(get("quantityMultiplier") || "1") || 1);

    rows.push({
      name,
      brand: get("brand") || "Store Brand",
      category: get("category") || "Staples, Rice & Dal",
      barcode: get("barcode") || undefined,
      hsnCode: get("hsnCode") || "0000",
      baseUnit,
      gstRate,
      variantLabel: get("variantLabel") || "1 Pack",
      quantityMultiplier,
      costPrice,
      mrp,
      sellingPrice,
      stockCount,
      lowStockThreshold,
      isOrganic: get("isOrganic").toLowerCase() === "true" || get("isOrganic") === "1",
      isFeatured: get("isFeatured").toLowerCase() === "true" || get("isFeatured") === "1",
      imageUrl: get("imageUrl") || undefined,
    });
  }

  return { rows, errors };
}
