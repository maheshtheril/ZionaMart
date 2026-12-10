import { DeliverySlot, GroceryProduct, StoreTenant } from "./types";

export const STORE_TENANTS: StoreTenant[] = [
  {
    id: "tenant-sri-lakshmi",
    slug: "sri-lakshmi",
    businessName: "Sri Lakshmi Provisions & Gourmet",
    tagline: "Trusted Indiranagar family store since 1998 — now delivered in 25 mins",
    establishedYear: 1998,
    areaLabel: "100 Feet Road, Indiranagar",
    city: "Bengaluru",
    address: "#412, 12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038",
    phone: "+91 98450 11223",
    whatsappNumber: "919845011223",
    upiId: "srilakshmiprovisions@okaxis",
    serviceablePincodes: ["560038", "560008", "560075", "560017"],
    accentColor: "#4d7c0f",
    accentDarkColor: "#365314",
    badgeText: "Heritage Store • Since 1998",
    expressMinutes: 25,
    freeDeliveryAbove: 499,
    deliveryFee: 29,
    minOrderAmount: 149,
    supportsKhata: true,
    rating: 4.9,
    reviewCount: 420,
  },
  {
    id: "tenant-royal-basket",
    slug: "royal-basket",
    businessName: "Royal Heritage Kirana & Organics",
    tagline: "Handpicked organic staples, cold-pressed oils & artisanal pantry",
    establishedYear: 2005,
    areaLabel: "Road No. 36, Jubilee Hills",
    city: "Hyderabad",
    address: "Plot 88, Road No. 36, Jubilee Hills, Hyderabad 500033",
    phone: "+91 98490 55443",
    whatsappNumber: "919849055443",
    upiId: "royalheritage@okicici",
    serviceablePincodes: ["500033", "500034", "500081"],
    accentColor: "#0f766e",
    accentDarkColor: "#115e59",
    badgeText: "Organic & Imported",
    expressMinutes: 30,
    freeDeliveryAbove: 699,
    deliveryFee: 35,
    minOrderAmount: 199,
    supportsKhata: true,
    rating: 4.8,
    reviewCount: 315,
  },
  {
    id: "tenant-annapurna-fresh",
    slug: "annapurna-fresh",
    businessName: "Annapurna Super Provision",
    tagline: "Daily farm produce, bulk monthly ration & wholesale prices",
    establishedYear: 2012,
    areaLabel: "4th Block, Koramangala",
    city: "Bengaluru",
    address: "#19, 80 Feet Road, 4th Block, Koramangala, Bengaluru 560034",
    phone: "+91 99001 77889",
    whatsappNumber: "919900177889",
    upiId: "annapurnasuper@ybl",
    serviceablePincodes: ["560034", "560095", "560047"],
    accentColor: "#b45309",
    accentDarkColor: "#78350f",
    badgeText: "Wholesale Value Packs",
    expressMinutes: 35,
    freeDeliveryAbove: 399,
    deliveryFee: 25,
    minOrderAmount: 99,
    supportsKhata: false,
    rating: 4.7,
    reviewCount: 280,
  },
];

export const GROCERY_CATEGORIES = [
  "All",
  "Fruits & Vegetables",
  "Staples, Rice & Dal",
  "Dairy & Bakery",
  "Oils & Ghee",
  "Tea, Coffee & Beverages",
  "Snacks & Gourmet",
  "Cleaning & Household",
] as const;

interface BaseProductTemplate {
  code: string;
  name: string;
  brand: string;
  category: string;
  hsnCode: string;
  baseUnit: "KG" | "PCS" | "LTR" | "PKT";
  gstRate: number;
  isFeatured?: boolean;
  isOrganic?: boolean;
  isLooseItem?: boolean;
  searchKeywords: string[];
  emoji: string;
  bgTint: string;
  variants: {
    suffix: string;
    label: string;
    quantityMultiplier: number;
    mrp: number;
    sellingPrice: number;
    stockCount: number;
  }[];
}

const MASTER_CATALOG: BaseProductTemplate[] = [
  {
    code: "sona-masoori",
    name: "Aged Sona Masoori Raw Rice (12-Month Old)",
    brand: "Shop Reserve",
    category: "Staples, Rice & Dal",
    hsnCode: "1006",
    baseUnit: "KG",
    gstRate: 5,
    isFeatured: true,
    isLooseItem: true,
    searchKeywords: ["chawal", "rice", "sona", "masoori", "biryani", "staples"],
    emoji: "🌾",
    bgTint: "#fef3c7",
    variants: [
      { suffix: "1kg", label: "1 kg Loose Pack", quantityMultiplier: 1, mrp: 82, sellingPrice: 72, stockCount: 85 },
      { suffix: "5kg", label: "5 kg Family Bag", quantityMultiplier: 5, mrp: 395, sellingPrice: 345, stockCount: 30 },
      { suffix: "25kg", label: "25 kg Gunny Bag", quantityMultiplier: 25, mrp: 1920, sellingPrice: 1650, stockCount: 12 },
    ],
  },
  {
    code: "toor-dal",
    name: "Unpolished Organic Toor Dal (Arhar)",
    brand: "24 Mantra / Store Select",
    category: "Staples, Rice & Dal",
    hsnCode: "0713",
    baseUnit: "KG",
    gstRate: 5,
    isFeatured: true,
    isOrganic: true,
    isLooseItem: true,
    searchKeywords: ["dal", "toor", "tuar", "arhar", "lentils", "pulses"],
    emoji: "🥣",
    bgTint: "#fef9c3",
    variants: [
      { suffix: "500g", label: "500 g", quantityMultiplier: 0.5, mrp: 105, sellingPrice: 92, stockCount: 60 },
      { suffix: "1kg", label: "1 kg", quantityMultiplier: 1, mrp: 205, sellingPrice: 178, stockCount: 45 },
      { suffix: "2kg", label: "2 kg Value", quantityMultiplier: 2, mrp: 400, sellingPrice: 345, stockCount: 20 },
    ],
  },
  {
    code: "sharbati-atta",
    name: "MP Sharbati Chakki Fresh Whole Wheat Atta",
    brand: "Aashirvaad / Mill Fresh",
    category: "Staples, Rice & Dal",
    hsnCode: "1101",
    baseUnit: "KG",
    gstRate: 5,
    isFeatured: true,
    searchKeywords: ["atta", "aata", "wheat", "flour", "roti", "chapati"],
    emoji: "🫓",
    bgTint: "#ffedd5",
    variants: [
      { suffix: "5kg", label: "5 kg Pack", quantityMultiplier: 5, mrp: 315, sellingPrice: 279, stockCount: 40 },
      { suffix: "10kg", label: "10 kg Saver Pack", quantityMultiplier: 10, mrp: 610, sellingPrice: 535, stockCount: 22 },
    ],
  },
  {
    code: "nandini-milk",
    name: "Nandini GoodLife Toned Fresh Milk",
    brand: "Nandini",
    category: "Dairy & Bakery",
    hsnCode: "0401",
    baseUnit: "LTR",
    gstRate: 0,
    isFeatured: true,
    searchKeywords: ["milk", "doodh", "dairy", "nandini", "tea"],
    emoji: "🥛",
    bgTint: "#e0f2fe",
    variants: [
      { suffix: "500ml", label: "500 ml Pouch", quantityMultiplier: 0.5, mrp: 27, sellingPrice: 27, stockCount: 90 },
      { suffix: "1l", label: "1 L Tetra Pak", quantityMultiplier: 1, mrp: 72, sellingPrice: 68, stockCount: 48 },
    ],
  },
  {
    code: "amul-butter",
    name: "Amul Pasteurised Salted Butter",
    brand: "Amul",
    category: "Dairy & Bakery",
    hsnCode: "0405",
    baseUnit: "PCS",
    gstRate: 12,
    searchKeywords: ["butter", "makhan", "amul", "bread", "breakfast"],
    emoji: "🧈",
    bgTint: "#fef08a",
    variants: [
      { suffix: "100g", label: "100 g Pack", quantityMultiplier: 1, mrp: 60, sellingPrice: 57, stockCount: 55 },
      { suffix: "500g", label: "500 g Tub", quantityMultiplier: 5, mrp: 285, sellingPrice: 269, stockCount: 18 },
    ],
  },
  {
    code: "sourdough-bread",
    name: "Artisanal Whole Wheat Multigrain Bread",
    brand: "The Baker's Dozen",
    category: "Dairy & Bakery",
    hsnCode: "1905",
    baseUnit: "PKT",
    gstRate: 0,
    searchKeywords: ["bread", "pav", "toast", "bakery", "multigrain"],
    emoji: "🍞",
    bgTint: "#fde68a",
    variants: [
      { suffix: "400g", label: "400 g Loaf", quantityMultiplier: 1, mrp: 65, sellingPrice: 59, stockCount: 25 },
    ],
  },
  {
    code: "desi-tomato",
    name: "Farm Fresh Hybrid / Nati Tomatoes",
    brand: "Daily Farm Harvest",
    category: "Fruits & Vegetables",
    hsnCode: "0702",
    baseUnit: "KG",
    gstRate: 0,
    isFeatured: true,
    isLooseItem: true,
    searchKeywords: ["tomato", "tamatar", "vegetables", "sabzi"],
    emoji: "🍅",
    bgTint: "#fee2e2",
    variants: [
      { suffix: "500g", label: "500 g", quantityMultiplier: 0.5, mrp: 28, sellingPrice: 22, stockCount: 70 },
      { suffix: "1kg", label: "1 kg", quantityMultiplier: 1, mrp: 54, sellingPrice: 42, stockCount: 55 },
    ],
  },
  {
    code: "red-onion",
    name: "Nashik Red Onions (Hand-Sorted)",
    brand: "Daily Farm Harvest",
    category: "Fruits & Vegetables",
    hsnCode: "0703",
    baseUnit: "KG",
    gstRate: 0,
    isLooseItem: true,
    searchKeywords: ["onion", "pyaaz", "kanda", "vegetables"],
    emoji: "🧅",
    bgTint: "#fce7f3",
    variants: [
      { suffix: "1kg", label: "1 kg", quantityMultiplier: 1, mrp: 58, sellingPrice: 48, stockCount: 90 },
      { suffix: "2kg", label: "2 kg Mesh Bag", quantityMultiplier: 2, mrp: 112, sellingPrice: 92, stockCount: 40 },
    ],
  },
  {
    code: "royal-gala-apple",
    name: "Imported Royal Gala Apples",
    brand: "Orchard Select",
    category: "Fruits & Vegetables",
    hsnCode: "0808",
    baseUnit: "KG",
    gstRate: 0,
    isFeatured: true,
    searchKeywords: ["apple", "seb", "fruit", "imported", "gala"],
    emoji: "🍎",
    bgTint: "#ffe4e6",
    variants: [
      { suffix: "4pcs", label: "4 pcs (approx 600 g)", quantityMultiplier: 0.6, mrp: 195, sellingPrice: 169, stockCount: 30 },
      { suffix: "1kg", label: "1 kg Box", quantityMultiplier: 1, mrp: 310, sellingPrice: 265, stockCount: 18 },
    ],
  },
  {
    code: "avocado-hass",
    name: "Hass Avocado (Ready to Eat)",
    brand: "Gourmet Fresh",
    category: "Fruits & Vegetables",
    hsnCode: "0804",
    baseUnit: "PCS",
    gstRate: 0,
    isOrganic: true,
    searchKeywords: ["avocado", "butter fruit", "salad", "gourmet"],
    emoji: "🥑",
    bgTint: "#dcfce7",
    variants: [
      { suffix: "1pc", label: "1 pc (180–220 g)", quantityMultiplier: 1, mrp: 145, sellingPrice: 119, stockCount: 22 },
      { suffix: "2pcs", label: "2 pcs Combo", quantityMultiplier: 2, mrp: 280, sellingPrice: 225, stockCount: 12 },
    ],
  },
  {
    code: "cold-pressed-groundnut",
    name: "Wood-Pressed Groundnut Cooking Oil",
    brand: "Gramiyaa / Ghani Pure",
    category: "Oils & Ghee",
    hsnCode: "1508",
    baseUnit: "LTR",
    gstRate: 5,
    isFeatured: true,
    isOrganic: true,
    searchKeywords: ["oil", "tel", "groundnut", "peanut", "cold pressed", "cooking"],
    emoji: "🫙",
    bgTint: "#fef3c7",
    variants: [
      { suffix: "1l", label: "1 L Glass Bottle", quantityMultiplier: 1, mrp: 340, sellingPrice: 298, stockCount: 28 },
      { suffix: "5l", label: "5 L Can", quantityMultiplier: 5, mrp: 1650, sellingPrice: 1420, stockCount: 10 },
    ],
  },
  {
    code: "a2-cow-ghee",
    name: "Bilona A2 Gir Cow Pure Desi Ghee",
    brand: "Kapiva / Two Brothers",
    category: "Oils & Ghee",
    hsnCode: "0405",
    baseUnit: "LTR",
    gstRate: 12,
    isFeatured: true,
    isOrganic: true,
    searchKeywords: ["ghee", "a2", "cow", "bilona", "desi"],
    emoji: "🍯",
    bgTint: "#fde68a",
    variants: [
      { suffix: "500ml", label: "500 ml Jar", quantityMultiplier: 0.5, mrp: 895, sellingPrice: 775, stockCount: 20 },
      { suffix: "1l", label: "1 L Jar", quantityMultiplier: 1, mrp: 1750, sellingPrice: 1490, stockCount: 10 },
    ],
  },
  {
    code: "filter-coffee",
    name: "Coorg Estate 80:20 Filter Coffee Powder",
    brand: "Malgudi / Cothas",
    category: "Tea, Coffee & Beverages",
    hsnCode: "0901",
    baseUnit: "PKT",
    gstRate: 5,
    isFeatured: true,
    searchKeywords: ["coffee", "filter", "kaapi", "coorg", "beverage"],
    emoji: "☕",
    bgTint: "#f5d0fe",
    variants: [
      { suffix: "250g", label: "250 g Roast Pack", quantityMultiplier: 1, mrp: 185, sellingPrice: 165, stockCount: 35 },
      { suffix: "500g", label: "500 g Value Pack", quantityMultiplier: 2, mrp: 360, sellingPrice: 315, stockCount: 20 },
    ],
  },
  {
    code: "assam-ctc-tea",
    name: "Red Label Natural Care Assam Leaf Tea",
    brand: "Brooke Bond",
    category: "Tea, Coffee & Beverages",
    hsnCode: "0902",
    baseUnit: "PKT",
    gstRate: 5,
    searchKeywords: ["tea", "chai", "chaha", "assam", "red label"],
    emoji: "🫖",
    bgTint: "#fee2e2",
    variants: [
      { suffix: "250g", label: "250 g Box", quantityMultiplier: 1, mrp: 165, sellingPrice: 148, stockCount: 42 },
      { suffix: "500g", label: "500 g Pack", quantityMultiplier: 2, mrp: 320, sellingPrice: 285, stockCount: 25 },
    ],
  },
  {
    code: "california-almonds",
    name: "Premium California Badam (Almonds)",
    brand: "Royal Dry Fruits",
    category: "Snacks & Gourmet",
    hsnCode: "0802",
    baseUnit: "KG",
    gstRate: 12,
    isFeatured: true,
    searchKeywords: ["badam", "almonds", "dry fruits", "nuts", "snacks"],
    emoji: "🥜",
    bgTint: "#ffedd5",
    variants: [
      { suffix: "250g", label: "250 g Pouch", quantityMultiplier: 0.25, mrp: 295, sellingPrice: 249, stockCount: 38 },
      { suffix: "500g", label: "500 g Jar", quantityMultiplier: 0.5, mrp: 580, sellingPrice: 479, stockCount: 22 },
      { suffix: "1kg", label: "1 kg Family Pack", quantityMultiplier: 1, mrp: 1140, sellingPrice: 929, stockCount: 14 },
    ],
  },
  {
    code: "dark-chocolate-makhana",
    name: "Roasted Foxnuts (Makhana) — Peri Peri",
    brand: "Farmley",
    category: "Snacks & Gourmet",
    hsnCode: "2008",
    baseUnit: "PKT",
    gstRate: 12,
    searchKeywords: ["makhana", "foxnuts", "healthy", "snacks", "namkeen"],
    emoji: "🍿",
    bgTint: "#fef2f2",
    variants: [
      { suffix: "70g", label: "70 g Tin", quantityMultiplier: 1, mrp: 120, sellingPrice: 99, stockCount: 30 },
    ],
  },
  {
    code: "surf-excel-matic",
    name: "Surf Excel Matic Front Load Liquid Detergent",
    brand: "Surf Excel",
    category: "Cleaning & Household",
    hsnCode: "3402",
    baseUnit: "LTR",
    gstRate: 18,
    searchKeywords: ["detergent", "surf", "washing", "liquid", "cleaning"],
    emoji: "🧴",
    bgTint: "#dbeafe",
    variants: [
      { suffix: "1l", label: "1 L Bottle", quantityMultiplier: 1, mrp: 245, sellingPrice: 215, stockCount: 35 },
      { suffix: "2l", label: "2 L Refill Pouch", quantityMultiplier: 2, mrp: 450, sellingPrice: 389, stockCount: 24 },
    ],
  },
  {
    code: "vim-dishwash-gel",
    name: "Vim Lemon Concentrated Dishwash Gel",
    brand: "Vim",
    category: "Cleaning & Household",
    hsnCode: "3402",
    baseUnit: "LTR",
    gstRate: 18,
    searchKeywords: ["vim", "dishwash", "bartan", "kitchen", "cleaning"],
    emoji: "🍋",
    bgTint: "#ecfccb",
    variants: [
      { suffix: "750ml", label: "750 ml Bottle", quantityMultiplier: 0.75, mrp: 175, sellingPrice: 149, stockCount: 40 },
      { suffix: "2l", label: "2 L Jumbo Can", quantityMultiplier: 2, mrp: 410, sellingPrice: 349, stockCount: 16 },
    ],
  },
];

/**
 * Generates tenant-specific catalog items so each shop owner can have their own
 * independent pricing, stock levels, and SKUs (mirroring ZionaPOS per-tenant Products).
 */
export function getProductsForTenant(tenantSlug: string): GroceryProduct[] {
  const tenant =
    STORE_TENANTS.find((t) => t.slug === tenantSlug) ?? STORE_TENANTS[0];

  // Slight per-store price variation to demonstrate independent store pricing
  const priceDelta =
    tenant.slug === "annapurna-fresh"
      ? -4
      : tenant.slug === "royal-basket"
      ? 5
      : 0;

  return MASTER_CATALOG.map((item) => {
    const variants = item.variants.map((v) => {
      const adjustedPrice = Math.max(
        10,
        Math.min(v.mrp, v.sellingPrice + priceDelta)
      );
      return {
        id: `${tenant.slug}-${item.code}-${v.suffix}`,
        label: v.label,
        quantityMultiplier: v.quantityMultiplier,
        mrp: v.mrp,
        sellingPrice: adjustedPrice,
        stockCount: v.stockCount,
      };
    });

    const primary = variants[0];

    return {
      id: `${tenant.slug}-${item.code}`,
      tenantId: tenant.id,
      name: item.name,
      brand: item.brand,
      category: item.category,
      hsnCode: item.hsnCode,
      baseUnit: item.baseUnit,
      mrp: primary.mrp,
      sellingPrice: primary.sellingPrice,
      gstRate: item.gstRate,
      currentStock: variants.reduce((sum, v) => sum + v.stockCount, 0),
      isFeatured: item.isFeatured,
      isOrganic: item.isOrganic,
      isLooseItem: item.isLooseItem,
      searchKeywords: item.searchKeywords,
      emoji: item.emoji,
      bgTint: item.bgTint,
      variants,
    };
  });
}

export function getDeliverySlotsForTenant(tenant: StoreTenant): DeliverySlot[] {
  return [
    {
      id: "express-now",
      mode: "EXPRESS",
      title: `Express Delivery (${tenant.expressMinutes} mins)`,
      subtitle: "Packed immediately by shop staff & dispatched",
      dayLabel: "Right Now",
      spotsLeft: 6,
    },
    {
      id: "today-evening",
      mode: "SLOT",
      title: "5:00 PM – 7:00 PM",
      subtitle: "Standard evening delivery slot",
      dayLabel: "Today",
      spotsLeft: 9,
    },
    {
      id: "today-night",
      mode: "SLOT",
      title: "7:30 PM – 9:30 PM",
      subtitle: "Late evening doorstep delivery",
      dayLabel: "Today",
      spotsLeft: 4,
    },
    {
      id: "tomorrow-morning",
      mode: "SLOT",
      title: "7:00 AM – 9:00 AM",
      subtitle: "Fresh milk, bread & morning vegetables",
      dayLabel: "Tomorrow",
      spotsLeft: 14,
    },
    {
      id: "store-pickup",
      mode: "PICKUP",
      title: "Self-Pickup from Counter",
      subtitle: "Zero delivery fee • Skip the billing queue",
      dayLabel: "Ready in 15 mins",
      feeOverride: 0,
      spotsLeft: 20,
    },
  ];
}
