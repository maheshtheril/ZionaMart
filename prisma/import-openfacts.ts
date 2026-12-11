import { PrismaClient } from "@prisma/client";
import { STORE_TENANTS } from "../src/lib/mock-stores";

const prisma = new PrismaClient();

const USER_AGENT = "Everything2U-CatalogImporter/1.0 (contact@everything2u.com)";

interface OpenFactsProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_url?: string;
  categories_tags?: string[];
  labels_tags?: string[];
}

interface ParsedPack {
  label: string;
  baseUnit: "KG" | "LTR" | "PCS" | "PKT";
  multiplier: number;
  gramsOrMl: number;
}

function isReadableTitle(text: string): boolean {
  if (!text || text.length < 3 || text.length > 95) return false;
  // Filter out barcode/registration-code prefixes or Indonesian BPOM / foreign street strings
  if (/^\d{3,}[-/\s]/.test(text) || /\b(bpom|jalan|nomor)\b/i.test(text)) return false;
  // Require at least 3 ASCII letters and avoid purely numeric or garbled strings
  const letters = text.match(/[A-Za-z]/g)?.length ?? 0;
  if (letters < 3) return false;
  // Filter out non-Latin scripts so Indian storefront titles render cleanly
  const nonAscii = text.match(/[^\x20-\x7E\u00A0-\u024F]/g)?.length ?? 0;
  return nonAscii <= 2;
}

function cleanBrand(raw?: string): string {
  if (!raw) return "Everything2U Select";
  const first = raw.split(",")[0]?.trim() ?? "";
  if (!first || first.length < 2 || !isReadableTitle(first + "   ")) {
    return "Everything2U Select";
  }
  return first.slice(0, 40);
}

function parseQuantity(rawQty?: string): ParsedPack {
  const fallback: ParsedPack = {
    label: "1 Pack",
    baseUnit: "PKT",
    multiplier: 1,
    gramsOrMl: 250,
  };
  if (!rawQty) return fallback;

  const normalized = rawQty.trim().replace(/\s+/g, " ");
  const m = normalized.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams|ml|l|ltr|litre|liters|pcs|pc|pack|tabs?|capsules?)/i);
  if (!m) {
    return {
      ...fallback,
      label: normalized.slice(0, 24) || "1 Pack",
    };
  }

  const num = parseFloat(m[1]);
  const unit = m[2].toLowerCase();

  if (unit === "kg") {
    return {
      label: `${num} kg`,
      baseUnit: "KG",
      multiplier: num,
      gramsOrMl: Math.round(num * 1000),
    };
  }
  if (unit === "g" || unit === "gm" || unit === "gms" || unit === "grams") {
    return {
      label: `${num} g`,
      baseUnit: "KG",
      multiplier: Math.max(0.05, Number((num / 1000).toFixed(3))),
      gramsOrMl: Math.round(num),
    };
  }
  if (unit === "l" || unit === "ltr" || unit === "litre" || unit === "liters") {
    return {
      label: `${num} L`,
      baseUnit: "LTR",
      multiplier: num,
      gramsOrMl: Math.round(num * 1000),
    };
  }
  if (unit === "ml") {
    return {
      label: `${num} ml`,
      baseUnit: "LTR",
      multiplier: Math.max(0.05, Number((num / 1000).toFixed(3))),
      gramsOrMl: Math.round(num),
    };
  }
  return {
    label: `${num} ${unit}`,
    baseUnit: "PCS",
    multiplier: num,
    gramsOrMl: Math.round(num * 100),
  };
}

function mapCategory(
  source: "FOOD" | "BEAUTY" | "PRODUCTS",
  name: string,
  tags: string[]
): {
  category: string;
  emoji: string;
  bgTint: string;
  gstRate: number;
  hsnCode: string;
} {
  const hay = `${name} ${tags.join(" ")}`.toLowerCase();

  if (source === "BEAUTY") {
    return {
      category: "Personal Care & Beauty",
      emoji: "🧴",
      bgTint: "#fce7f3",
      gstRate: 18,
      hsnCode: "3304",
    };
  }

  if (
    source === "PRODUCTS" ||
    /(detergent|dishwash|cleaner|surf|vim|harpic|lizol|bleach|laundry|soap bar|tissue|napkin|disinfect|sanitizer|phenyl|mop|brush)/.test(
      hay
    )
  ) {
    return {
      category: "Cleaning & Household",
      emoji: "🧹",
      bgTint: "#ecfeff",
      gstRate: 18,
      hsnCode: "3402",
    };
  }

  if (
    /(shampoo|toothpaste|colgate|pepsodent|face wash|moisturiz|lotion|deodorant|perfume|body wash|hair oil|cosmetic|cream|sunscreen|lip balm|soap)/.test(
      hay
    )
  ) {
    return {
      category: "Personal Care & Beauty",
      emoji: "🧴",
      bgTint: "#fce7f3",
      gstRate: 18,
      hsnCode: "3304",
    };
  }

  if (/(ghee|cooking oil|sunflower oil|mustard oil|olive oil|groundnut oil|coconut oil|sesame oil|refined oil|vanaspati|oils-and-fats)/.test(hay)) {
    return {
      category: "Oils & Ghee",
      emoji: "🫒",
      bgTint: "#fef3c7",
      gstRate: 5,
      hsnCode: "1512",
    };
  }

  if (/(milk|paneer|curd|yogurt|dahi|butter|cheese|bread|bun|pav|bakery|rusk|croissant|dairy|amul|nandini)/.test(hay)) {
    return {
      category: "Dairy & Bakery",
      emoji: "🥛",
      bgTint: "#e0f2fe",
      gstRate: 5,
      hsnCode: "0401",
    };
  }

  if (/(tea|chai|coffee|nescafe|bru|tata tea|juice|cola|pepsi|coke|sprite|drink|beverage|squash|horlicks|bournvita|water|soda)/.test(hay)) {
    return {
      category: "Tea, Coffee & Beverages",
      emoji: "☕",
      bgTint: "#ede9fe",
      gstRate: 12,
      hsnCode: "0902",
    };
  }

  if (/(fresh fruit|fresh vegetable|tomato|potato|onion|banana|apple|mango|orange|spinach|carrot|cucumber|fruits-and-vegetables)/.test(hay)) {
    return {
      category: "Fruits & Vegetables",
      emoji: "🥬",
      bgTint: "#dcfce7",
      gstRate: 0,
      hsnCode: "0709",
    };
  }

  if (/(rice|basmati|sona masoori|atta|wheat|flour|maida|besan|dal|lentil|pulse|rajma|chana|sugar|jaggery|salt|masala|spice|turmeric|chilli|cumin|oats|muesli|cornflakes|poha|suji|rava|semolina|pulses|cereals|flours)/.test(hay)) {
    return {
      category: "Staples, Rice & Dal",
      emoji: "🌾",
      bgTint: "#fef9c3",
      gstRate: 5,
      hsnCode: "1006",
    };
  }

  return {
    category: "Snacks & Gourmet",
    emoji: "🍪",
    bgTint: "#ffedd5",
    gstRate: 12,
    hsnCode: "1905",
  };
}

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function estimatePrices(code: string, category: string, gramsOrMl: number) {
  const hash = stableHash(code);
  const basePer100g =
    category === "Oils & Ghee"
      ? 26
      : category === "Personal Care & Beauty"
      ? 95
      : category === "Cleaning & Household"
      ? 35
      : category === "Tea, Coffee & Beverages"
      ? 45
      : category === "Dairy & Bakery"
      ? 28
      : category === "Staples, Rice & Dal"
      ? 18
      : category === "Fruits & Vegetables"
      ? 10
      : 38;

  const clampedSize = Math.min(5000, Math.max(40, gramsOrMl));
  const raw = (clampedSize / 100) * basePer100g * (0.75 + (hash % 55) / 100);
  const mrp = Math.max(15, Math.min(2499, Math.round(raw / 5) * 5));
  const discountPct = 5 + (hash % 14); // 5% to 18% off
  const sellingPrice = Math.max(10, Math.round((mrp * (100 - discountPct)) / 100));
  const stockCount = 15 + (hash % 75);

  return { mrp, sellingPrice, stockCount };
}

async function fetchJsonWithRetry(url: string): Promise<{ products?: OpenFactsProduct[] }> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        if (attempt === 3) return {};
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      return (await res.json()) as { products?: OpenFactsProduct[] };
    } catch {
      if (attempt === 3) return {};
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  return {};
}

interface FetchBatchConfig {
  source: "FOOD" | "BEAUTY" | "PRODUCTS";
  baseUrl: string;
  queryParams: string;
  pages: number;
  label: string;
}

async function runImport() {
  const targetTenant = STORE_TENANTS[0];
  const dbTenant = await prisma.storeTenant.findUnique({
    where: { slug: targetTenant.slug },
  });

  if (!dbTenant) {
    throw new Error(`Tenant '${targetTenant.slug}' not found in DB. Run prisma:seed first.`);
  }

  const batches: FetchBatchConfig[] = [
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&sort_by=unique_scans_n&page_size=100",
      pages: 4,
      label: "OpenFoodFacts India (Popular)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=dairies&sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenFoodFacts India (Dairy)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=cereals-and-potatoes&sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenFoodFacts India (Staples & Grains)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=fats&sort_by=unique_scans_n&page_size=100",
      pages: 2,
      label: "OpenFoodFacts India (Oils & Fats)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=fruits-and-vegetables-based-foods&sort_by=unique_scans_n&page_size=100",
      pages: 2,
      label: "OpenFoodFacts India (Fruits & Veg)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=snacks&sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenFoodFacts India (Snacks & Biscuits)",
    },
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&categories_tags_en=beverages&sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenFoodFacts India (Beverages)",
    },
    {
      source: "BEAUTY",
      baseUrl: "https://world.openbeautyfacts.org/api/v2/search",
      queryParams: "countries_tags_en=india&sort_by=unique_scans_n&page_size=100",
      pages: 4,
      label: "OpenBeautyFacts India",
    },
    {
      source: "PRODUCTS",
      baseUrl: "https://world.openproductsfacts.org/api/v2/search",
      queryParams: "sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenProductsFacts Household",
    },
  ];

  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();

  const productRows: {
    id: string;
    tenantId: string;
    name: string;
    brand: string;
    category: string;
    barcode: string;
    hsnCode: string;
    baseUnit: string;
    mrp: number;
    sellingPrice: number;
    gstRate: number;
    currentStock: number;
    isFeatured: boolean;
    isOrganic: boolean;
    isLooseItem: boolean;
    searchKeywords: string[];
    emoji: string;
    imageUrl: string;
    bgTint: string;
  }[] = [];

  const variantRows: {
    id: string;
    productId: string;
    label: string;
    quantityMultiplier: number;
    mrp: number;
    sellingPrice: number;
    stockCount: number;
    sortOrder: number;
  }[] = [];

  const fields = "code,product_name,product_name_en,brands,quantity,image_front_small_url,image_front_url,categories_tags,labels_tags";

  for (const batch of batches) {
    console.log(`Fetching ${batch.label}...`);
    for (let page = 1; page <= batch.pages; page++) {
      const url = `${batch.baseUrl}?${batch.queryParams}&page=${page}&fields=${fields}`;
      const data = await fetchJsonWithRetry(url);
      const items = data.products ?? [];
      if (items.length === 0) break;

      let addedThisPage = 0;
      for (const item of items) {
        const code = (item.code ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
        const rawName = (item.product_name_en || item.product_name || "").trim();
        const imageUrl = (item.image_front_small_url || item.image_front_url || "").trim();

        if (!code || code.length < 4) continue;
        if (!imageUrl.startsWith("https://")) continue;
        if (!isReadableTitle(rawName)) continue;
        if (seenCodes.has(code)) continue;

        const brand = cleanBrand(item.brands);
        const nameKey = `${brand.toLowerCase()}::${rawName.toLowerCase()}`;
        if (seenNames.has(nameKey)) continue;

        const tags = [...(item.categories_tags ?? []), ...(item.labels_tags ?? [])];
        const mapped = mapCategory(batch.source, rawName, tags);
        const pack = parseQuantity(item.quantity);
        const { mrp, sellingPrice, stockCount } = estimatePrices(
          code,
          mapped.category,
          pack.gramsOrMl
        );

        const isOrganic = tags.some((t) => t.includes("organic")) || /\borganic\b/i.test(rawName);
        const productId = `${dbTenant.slug}-of-${code}`;
        const keywords = Array.from(
          new Set(
            `${rawName} ${brand} ${mapped.category}`
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .filter((w) => w.length >= 2)
              .slice(0, 14)
          )
        );

        seenCodes.add(code);
        seenNames.add(nameKey);
        addedThisPage++;

        productRows.push({
          id: productId,
          tenantId: dbTenant.id,
          name: rawName,
          brand,
          category: mapped.category,
          barcode: code,
          hsnCode: mapped.hsnCode,
          baseUnit: pack.baseUnit,
          mrp,
          sellingPrice,
          gstRate: mapped.gstRate,
          currentStock: stockCount,
          isFeatured: false,
          isOrganic,
          isLooseItem: false,
          searchKeywords: keywords,
          emoji: mapped.emoji,
          imageUrl,
          bgTint: mapped.bgTint,
        });

        variantRows.push({
          id: `${productId}-v1`,
          productId,
          label: pack.label,
          quantityMultiplier: pack.multiplier,
          mrp,
          sellingPrice,
          stockCount,
          sortOrder: 0,
        });
      }

      console.log(`  Page ${page}/${batch.pages}: +${addedThisPage} clean products (total ${productRows.length})`);
      // Polite pause between pages to avoid rate limiting
      await new Promise((r) => setTimeout(r, 600));
    }
  }

  console.log(`\nInserting ${productRows.length} products into Postgres...`);

  // Clear previously imported OpenFacts rows so re-runs stay clean & up to date
  await prisma.groceryProduct.deleteMany({
    where: {
      tenantId: dbTenant.id,
      id: { startsWith: `${dbTenant.slug}-of-` },
    },
  });

  const CHUNK = 250;
  for (let i = 0; i < productRows.length; i += CHUNK) {
    await prisma.groceryProduct.createMany({
      data: productRows.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    await prisma.packVariant.createMany({
      data: variantRows.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    console.log(`  Inserted ${Math.min(i + CHUNK, productRows.length)} / ${productRows.length}`);
  }

  const counts = await prisma.groceryProduct.groupBy({
    by: ["category"],
    where: { tenantId: dbTenant.id },
    _count: { _all: true },
  });
  console.log("\nCatalog summary by category:");
  for (const c of counts) {
    console.log(`  ${c.category}: ${c._count._all}`);
  }
}

runImport()
  .catch((err) => {
    console.error("Import failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
