import { PrismaClient } from "@prisma/client";
import { STORE_TENANTS } from "../src/lib/mock-stores";

const prisma = new PrismaClient();

const USER_AGENT = "Everything2U-CatalogImporter/2.0 (contact@everything2u.com)";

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

const SPAM_OR_NON_INDIAN_REGEX =
  /\b(qwert|asdf|bfgfg|ror|farb|tsdt|bpom|jalan|nomor|ocb|zigzag|lighter|cigarette|tobacco|vape|huile|liquide|vaisselle|luchtverfrisser|détachant|eau thermale|savon|crème|zitronen|myrtilles|grožđe|beurre|chocolat|au lait|sans sucre|solspre|gokshuradi|guggul|benzoyl|collagen|whey|omega-3|omega 3|fish oil|inhaler|tablet|capsule|syrup|drops|salmon|peeling solution|wasgel|melkproteïne)\b/i;

function isReadableTitle(text: string): boolean {
  if (!text || text.length < 4 || text.length > 95) return false;
  if (/^\d{3,}[-/\s]/.test(text)) return false;
  if (SPAM_OR_NON_INDIAN_REGEX.test(text)) return false;
  if (/^(food|test|item|product)$/i.test(text.trim())) return false;

  const letters = text.match(/[A-Za-z]/g)?.length ?? 0;
  if (letters < 4) return false;

  const nonAscii = text.match(/[^\x20-\x7E\u00A0-\u024F]/g)?.length ?? 0;
  return nonAscii <= 1;
}

function cleanBrand(raw?: string): string {
  if (!raw) return "Everything2U Select";
  const first = raw.split(",")[0]?.trim() ?? "";
  if (
    !first ||
    first.length < 2 ||
    SPAM_OR_NON_INDIAN_REGEX.test(first) ||
    /^(unknown|\?|none|s g a|tsdt|bfgfg)$/i.test(first) ||
    (first.match(/[A-Za-z]/g)?.length ?? 0) < 2
  ) {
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
  const m = normalized.match(
    /(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams|ml|l|ltr|litre|liters|pcs|pc|pack)/i
  );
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

interface CategoryMatch {
  category: string;
  emoji: string;
  bgTint: string;
  gstRate: number;
  hsnCode: string;
}

/**
 * Strictly classifies a product into the right supermarket aisle,
 * returning null if the item is noisy, mis-sourced, or ambiguous.
 */
function classifyCleanProduct(
  source: "FOOD" | "BEAUTY" | "PRODUCTS",
  name: string,
  brand: string,
  tags: string[]
): CategoryMatch | null {
  const title = `${brand} ${name}`.toLowerCase();
  const fullHay = `${title} ${tags.join(" ")}`.toLowerCase();

  const looksLikeFood =
    /\b(biscuit|cookie|cracker|wafer|chocolate|candy|toffee|chips|crisps|kurkure|namkeen|bhujia|cheese|yogurt|yoghurt|curd|paneer|butter|ghee|atta|flour|rice|dal|lentil|bread|noodle|pasta|maggi|tea|coffee|juice|cola|pepsi|coke|sprite|fresh cream|ice cream|milkshake|honey|sugar|salt|masala|spice|pickle|sauce|ketchup|jam|nutella)\b/i.test(
      title
    );

  // 1. Household & Cleaning (must explicitly match cleaning/household items)
  if (
    /\b(detergent|washing powder|fabric conditioner|fabric softener|dishwash|dish wash|dish bar|vim bar|surf excel|ariel|tide|rin bar|harpic|lizol|colin|domex|phenyl|toilet cleaner|floor cleaner|glass cleaner|drain cleaner|flush tab|bleach|stain remover|air freshener|room freshener|air wick|odonil|mosquito|good knight|all out|hit spray|tissue|toilet paper|kitchen roll|paper towel|aluminium foil|cling wrap|garbage bag|trash bag|scrubber|sponge|mop|broom|surface cleanser|surface cleaner)\b/i.test(
      title
    ) &&
    !looksLikeFood
  ) {
    return {
      category: "Cleaning & Household",
      emoji: "🧹",
      bgTint: "#ecfeff",
      gstRate: 18,
      hsnCode: "3402",
    };
  }

  // Never let generic OpenProductsFacts items leak into wrong categories if they aren't cleaning/beauty
  if (source === "PRODUCTS") {
    if (
      /\b(hand wash|handwash|body wash|shower gel|soap|shampoo|toothpaste|deodorant|lotion|moisturizer|sanitizer)\b/i.test(
        title
      ) &&
      !looksLikeFood
    ) {
      return {
        category: "Personal Care & Beauty",
        emoji: "🧴",
        bgTint: "#fce7f3",
        gstRate: 18,
        hsnCode: "3304",
      };
    }
    return null;
  }

  // 2. Personal Care & Beauty (reject any food items mis-uploaded to OpenBeautyFacts)
  if (source === "BEAUTY") {
    if (looksLikeFood) return null;
    if (
      /\b(shampoo|conditioner|soap|body wash|shower gel|face wash|cleanser|toothpaste|toothbrush|mouthwash|lotion|moisturiz|body milk|sunscreen|deodorant|roll on|perfume|hair oil|hair colour|hair color|hair mask|hair serum|absolut repair|face cream|night cream|day cream|dark spot|cream|talc|shaving|razor|sanitary|lipstick|kajal|mascara|lip balm|hand wash|handwash|sanitizer|serum|toner|scrub)\b/i.test(
        title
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
    return null;
  }

  // From here on, source === "FOOD"
  // If a hair oil / soap sneaked into OpenFoodFacts India, put it in Personal Care (not Oils & Ghee!)
  if (/\b(hair oil|body oil|massage oil|soap|shampoo|toothpaste|face wash|body lotion)\b/i.test(title)) {
    return {
      category: "Personal Care & Beauty",
      emoji: "🧴",
      bgTint: "#fce7f3",
      gstRate: 18,
      hsnCode: "3304",
    };
  }
  if (/\bparachute\b/i.test(title) && !/\b(cooking|edible|100% pure)\b/i.test(title)) {
    return {
      category: "Personal Care & Beauty",
      emoji: "🧴",
      bgTint: "#fce7f3",
      gstRate: 18,
      hsnCode: "3305",
    };
  }

  // Health drinks (Bournvita / Horlicks) before Cadbury chocolate check
  if (/\b(bournvita|bourn vita|horlicks|boost|complan)\b/i.test(title)) {
    return {
      category: "Tea, Coffee & Beverages",
      emoji: "☕",
      bgTint: "#ede9fe",
      gstRate: 12,
      hsnCode: "1901",
    };
  }

  // 3. Snacks, Biscuits, Chocolates, Condiments & Instant Food FIRST
  //    (prevents "Dairy Milk" -> Dairy, "Kurkure Masala" -> Staples, "Tangy Tomato Chips" -> Fruits & Veg)
  if (
    /\b(chip|chips|wafer|wafers|crisp|crisps|kurkure|puffcorn|lays|lay's|pringles|doritos|cheetos|bingo|balaji|haldiram|bikaji|namkeen|bhujia|sev|mixture|chakli|bakarwadi|makhana|popcorn|chocolate|dairy milk|5 star|kitkat|perk|munch|cadbury|ferrero|nutella|candy|candies|toffee|gummy|biscuit|biscuits|cookie|cookies|cracker|crackers|rusk|oreo|parle|britannia|bourbon|marie|good day|hide & seek|dark fantasy|noodle|noodles|maggi|yippee|pasta|macaroni|ketchup|sauce|mayo|mayonnaise|vinegar|jam|peanut butter|almond butter|spread|pickle|achaar|papad|almond|almonds|badam|cashew|kaju|pistachio|pista|walnut|raisin|dates|dry fruit|cornflakes|chocos|muesli)\b/i.test(
      title
    )
  ) {
    return {
      category: "Snacks & Gourmet",
      emoji: "🍪",
      bgTint: "#ffedd5",
      gstRate: 12,
      hsnCode: "1905",
    };
  }

  // 4. Oils & Ghee (cooking oils & ghee only)
  if (
    /\b(ghee|sunflower oil|mustard oil|groundnut oil|olive oil|gingelly oil|sesame oil|rice bran oil|soyabean oil|soya oil|canola oil|refined oil|cooking oil|vegetable oil|coconut oil)\b/i.test(
      title
    )
  ) {
    return {
      category: "Oils & Ghee",
      emoji: "🫒",
      bgTint: "#fef3c7",
      gstRate: 5,
      hsnCode: "1512",
    };
  }

  // 5. Tea, Coffee & Beverages
  if (
    /\b(tea|chai|green tea|masala tea|coffee|nescafe|bru|espresso|juice|nectar|tropicana|real fruit|b natural|paper boat|maaza|slice|frooti|coca-cola|coca cola|coke|pepsi|sprite|fanta|thums up|limca|mirinda|mountain dew|7up|energy drink|red bull|monster|hell energy|gatorade|bournvita|horlicks|boost|complan|squash|sharbat|rooh afza|mineral water|sparkling water|soda|soft drink|drink)\b/i.test(
      title
    ) &&
    !/\b(chocolate|vinegar|oil|ghee)\b/i.test(title)
  ) {
    return {
      category: "Tea, Coffee & Beverages",
      emoji: "☕",
      bgTint: "#ede9fe",
      gstRate: 12,
      hsnCode: "0902",
    };
  }

  // 6. Dairy & Bakery
  if (
    /\b(milk|doodh|curd|dahi|yogurt|yoghurt|lassi|chaas|buttermilk|paneer|cheese|mozzarella|cheddar|butter|fresh cream|whipping cream|bread|loaf|pav|bun|toast|croissant|muffin|cake|khari)\b/i.test(
      title
    ) &&
    !/\b(peanut butter|almond butter|cocoa butter|chocolate|dairy milk|body)\b/i.test(title)
  ) {
    return {
      category: "Dairy & Bakery",
      emoji: "🥛",
      bgTint: "#e0f2fe",
      gstRate: 5,
      hsnCode: "0401",
    };
  }

  // 7. Staples, Rice & Dal
  if (
    /\b(rice|basmati|sona masoori|kolam|atta|chakki|wheat flour|besan|maida|suji|sooji|rava|semolina|poha|dal|toor|tuar|arhar|moong|masoor|urad|chana|rajma|kabuli|lentil|pulse|sugar|jaggery|gud|salt|namak|turmeric|haldi|chilli powder|mirch|coriander powder|dhania|jeera|cumin|garam masala|cardamom|elaichi|clove|black pepper|spice|masala|oats|quinoa|dalia|vermicelli|sattu|honey)\b/i.test(
      title
    ) ||
    fullHay.includes("en:rices") ||
    fullHay.includes("en:pulses") ||
    fullHay.includes("en:flours")
  ) {
    return {
      category: "Staples, Rice & Dal",
      emoji: "🌾",
      bgTint: "#fef9c3",
      gstRate: 5,
      hsnCode: "1006",
    };
  }

  // Skip anything ambiguous instead of dumping it into the wrong aisle
  return null;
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
      : 38;

  const clampedSize = Math.min(5000, Math.max(40, gramsOrMl));
  const raw = (clampedSize / 100) * basePer100g * (0.75 + (hash % 55) / 100);
  const mrp = Math.max(15, Math.min(2499, Math.round(raw / 5) * 5));
  const discountPct = 5 + (hash % 14);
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
        await new Promise((r) => setTimeout(r, 1000 * attempt));
        continue;
      }
      return (await res.json()) as { products?: OpenFactsProduct[] };
    } catch {
      if (attempt === 3) return {};
      await new Promise((r) => setTimeout(r, 1000 * attempt));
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
      pages: 6,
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
      label: "OpenFoodFacts India (Staples)",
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
    // Targeted Indian staples & household brands so those aisles are well-stocked
    {
      source: "FOOD",
      baseUrl: "https://in.openfoodfacts.org/api/v2/search",
      queryParams: "brands_tags=tata-sampann,aashirvaad,india-gate,daawat,fortune,everest,mdh,tata-salt&page_size=100",
      pages: 2,
      label: "Indian Staple Brands",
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
      queryParams: "countries_tags_en=india&sort_by=unique_scans_n&page_size=100",
      pages: 3,
      label: "OpenProductsFacts India",
    },
    {
      source: "PRODUCTS",
      baseUrl: "https://world.openproductsfacts.org/api/v2/search",
      queryParams: "categories_tags_en=detergents&sort_by=unique_scans_n&page_size=100",
      pages: 2,
      label: "OpenProductsFacts Detergents",
    },
    {
      source: "PRODUCTS",
      baseUrl: "https://world.openproductsfacts.org/api/v2/search",
      queryParams: "brands_tags=dettol,surf-excel,vim,harpic,lizol,ariel,tide&page_size=100",
      pages: 1,
      label: "Indian Household Brands",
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

  const fields =
    "code,product_name,product_name_en,brands,quantity,image_front_small_url,image_front_url,categories_tags,labels_tags";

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
        const mapped = classifyCleanProduct(batch.source, rawName, brand, tags);
        if (!mapped) continue;

        const pack = parseQuantity(item.quantity);
        const { mrp, sellingPrice, stockCount } = estimatePrices(
          code,
          mapped.category,
          pack.gramsOrMl
        );

        const isOrganic =
          tags.some((t) => t.includes("organic")) || /\borganic\b/i.test(rawName);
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

      console.log(
        `  Page ${page}/${batch.pages}: +${addedThisPage} clean products (total ${productRows.length})`
      );
      await new Promise((r) => setTimeout(r, 450));
    }
  }

  console.log(`\nInserting ${productRows.length} clean products into Postgres...`);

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
    console.log(
      `  Inserted ${Math.min(i + CHUNK, productRows.length)} / ${productRows.length}`
    );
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
