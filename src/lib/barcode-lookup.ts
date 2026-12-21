export interface BarcodeLookupResult {
  found: boolean;
  source?: "local_catalog" | "openfoodfacts" | "openbeautyfacts";
  barcode: string;
  name?: string;
  brand?: string;
  category?: string;
  variantLabel?: string;
  quantityMultiplier?: number;
  baseUnit?: "KG" | "PCS" | "LTR" | "PKT";
  imageUrl?: string;
  isOrganic?: boolean;
}

function mapTagsToCategory(tags: string[] = []): string {
  const joined = tags.join(" ").toLowerCase();
  if (/(shampoo|soap|cosmetic|skin|hair|toothpaste|beauty|lotion|face|deodorant)/.test(joined)) {
    return "Personal Care & Beauty";
  }
  if (/(detergent|clean|dishwash|household|bleach|disinfectant)/.test(joined)) {
    return "Cleaning & Household";
  }
  if (/(milk|cheese|butter|yogurt|curd|paneer|dairy|bread|bakery|cake)/.test(joined)) {
    return "Dairy & Bakery";
  }
  if (/(oil|ghee|mustard-oil|coconut-oil|sunflower-oil)/.test(joined)) {
    return "Oils & Ghee";
  }
  if (/(tea|coffee|juice|beverage|soda|drink|water)/.test(joined)) {
    return "Tea, Coffee & Beverages";
  }
  if (/(snack|biscuit|chip|chocolate|namkeen|cookie|sweet|noodle)/.test(joined)) {
    return "Snacks & Gourmet";
  }
  if (/(fruit|vegetable|produce|fresh)/.test(joined)) {
    return "Fruits & Vegetables";
  }
  return "Staples, Rice & Dal";
}

function parseQuantityString(raw?: string): {
  variantLabel: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  quantityMultiplier: number;
} {
  const text = (raw ?? "").trim().toLowerCase();
  const match = text.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|ml|l|ltr|pcs|pc|pack|pkt)\b/);
  if (!match) {
    return { variantLabel: "1 Pack", baseUnit: "PKT", quantityMultiplier: 1 };
  }
  const num = Number(match[1]);
  const unit = match[2];
  if (unit === "kg") {
    return { variantLabel: `${num} kg`, baseUnit: "KG", quantityMultiplier: num };
  }
  if (unit === "g" || unit === "gm") {
    return {
      variantLabel: `${num} g`,
      baseUnit: "KG",
      quantityMultiplier: Math.round((num / 1000) * 1000) / 1000,
    };
  }
  if (unit === "l" || unit === "ltr") {
    return { variantLabel: `${num} L`, baseUnit: "LTR", quantityMultiplier: num };
  }
  if (unit === "ml") {
    return {
      variantLabel: `${num} ml`,
      baseUnit: "LTR",
      quantityMultiplier: Math.round((num / 1000) * 1000) / 1000,
    };
  }
  return {
    variantLabel: `${num} ${unit === "pcs" || unit === "pc" ? "pcs" : "Pack"}`,
    baseUnit: "PCS",
    quantityMultiplier: Math.max(1, num),
  };
}

export async function fetchOpenFactsByBarcode(
  barcode: string
): Promise<BarcodeLookupResult | null> {
  const clean = barcode.replace(/[^0-9A-Za-z]/g, "").trim();
  if (clean.length < 4) return null;

  const sources: Array<{
    host: string;
    source: "openfoodfacts" | "openbeautyfacts";
  }> = [
    { host: "https://world.openfoodfacts.org", source: "openfoodfacts" },
    { host: "https://world.openbeautyfacts.org", source: "openbeautyfacts" },
  ];

  for (const entry of sources) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(
        `${entry.host}/api/v2/product/${encodeURIComponent(clean)}.json?fields=product_name,product_name_en,brands,quantity,image_front_url,image_front_small_url,categories_tags,labels_tags`,
        {
          headers: {
            "User-Agent": "ZionaMart-CatalogLookup/1.0 (https://ziona-mart.vercel.app)",
          },
          signal: controller.signal,
          cache: "no-store",
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          product_name_en?: string;
          brands?: string;
          quantity?: string;
          image_front_url?: string;
          image_front_small_url?: string;
          categories_tags?: string[];
          labels_tags?: string[];
        };
      };

      if (json.status !== 1 || !json.product) continue;
      const p = json.product;
      const name = (p.product_name_en || p.product_name || "").trim();
      const imageUrl = (p.image_front_url || p.image_front_small_url || "").trim();
      if (!name && !imageUrl) continue;

      const parsedPack = parseQuantityString(p.quantity);
      const brand = (p.brands?.split(",")[0] ?? "").trim() || "Store Brand";
      const labels = (p.labels_tags ?? []).join(" ").toLowerCase();

      return {
        found: true,
        source: entry.source,
        barcode: clean,
        name: name || undefined,
        brand,
        category:
          entry.source === "openbeautyfacts"
            ? "Personal Care & Beauty"
            : mapTagsToCategory(p.categories_tags),
        variantLabel: parsedPack.variantLabel,
        quantityMultiplier: parsedPack.quantityMultiplier,
        baseUnit: parsedPack.baseUnit,
        imageUrl: imageUrl || undefined,
        isOrganic: labels.includes("organic"),
      };
    } catch {
      // Try next source on timeout/network failure
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
