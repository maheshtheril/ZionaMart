import { PrismaClient } from "@prisma/client";
import { getProductsForTenant, STORE_TENANTS } from "../src/lib/mock-stores";

const prisma = new PrismaClient();

export async function seedZionaMart() {
  for (const tenant of STORE_TENANTS) {
    await prisma.storeTenant.upsert({
      where: { id: tenant.id },
      update: {
        slug: tenant.slug,
        businessName: tenant.businessName,
        tagline: tenant.tagline,
        establishedYear: tenant.establishedYear,
        areaLabel: tenant.areaLabel,
        city: tenant.city,
        address: tenant.address,
        phone: tenant.phone,
        whatsappNumber: tenant.whatsappNumber,
        upiId: tenant.upiId,
        serviceablePincodes: tenant.serviceablePincodes,
        accentColor: tenant.accentColor,
        accentDarkColor: tenant.accentDarkColor,
        badgeText: tenant.badgeText,
        expressMinutes: tenant.expressMinutes,
        freeDeliveryAbove: tenant.freeDeliveryAbove,
        deliveryFee: tenant.deliveryFee,
        minOrderAmount: tenant.minOrderAmount,
        supportsKhata: tenant.supportsKhata,
        rating: tenant.rating,
        reviewCount: tenant.reviewCount,
      },
      create: {
        id: tenant.id,
        slug: tenant.slug,
        businessName: tenant.businessName,
        tagline: tenant.tagline,
        establishedYear: tenant.establishedYear,
        areaLabel: tenant.areaLabel,
        city: tenant.city,
        address: tenant.address,
        phone: tenant.phone,
        whatsappNumber: tenant.whatsappNumber,
        upiId: tenant.upiId,
        serviceablePincodes: tenant.serviceablePincodes,
        accentColor: tenant.accentColor,
        accentDarkColor: tenant.accentDarkColor,
        badgeText: tenant.badgeText,
        expressMinutes: tenant.expressMinutes,
        freeDeliveryAbove: tenant.freeDeliveryAbove,
        deliveryFee: tenant.deliveryFee,
        minOrderAmount: tenant.minOrderAmount,
        supportsKhata: tenant.supportsKhata,
        rating: tenant.rating,
        reviewCount: tenant.reviewCount,
      },
    });

    const products = getProductsForTenant(tenant.slug);
    for (const product of products) {
      await prisma.groceryProduct.upsert({
        where: { id: product.id },
        update: {
          name: product.name,
          brand: product.brand,
          category: product.category,
          hsnCode: product.hsnCode,
          baseUnit: product.baseUnit,
          mrp: product.mrp,
          sellingPrice: product.sellingPrice,
          gstRate: product.gstRate,
          currentStock: product.currentStock,
          isFeatured: Boolean(product.isFeatured),
          isOrganic: Boolean(product.isOrganic),
          isLooseItem: Boolean(product.isLooseItem),
          searchKeywords: product.searchKeywords,
          emoji: product.emoji,
          imageUrl: product.imageUrl ?? null,
          bgTint: product.bgTint,
        },
        create: {
          id: product.id,
          tenantId: tenant.id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          hsnCode: product.hsnCode,
          baseUnit: product.baseUnit,
          mrp: product.mrp,
          sellingPrice: product.sellingPrice,
          gstRate: product.gstRate,
          currentStock: product.currentStock,
          isFeatured: Boolean(product.isFeatured),
          isOrganic: Boolean(product.isOrganic),
          isLooseItem: Boolean(product.isLooseItem),
          searchKeywords: product.searchKeywords,
          emoji: product.emoji,
          imageUrl: product.imageUrl ?? null,
          bgTint: product.bgTint,
        },
      });

      for (let i = 0; i < product.variants.length; i++) {
        const v = product.variants[i];
        await prisma.packVariant.upsert({
          where: { id: v.id },
          update: {
            label: v.label,
            quantityMultiplier: v.quantityMultiplier,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            stockCount: v.stockCount,
            sortOrder: i,
          },
          create: {
            id: v.id,
            productId: product.id,
            label: v.label,
            quantityMultiplier: v.quantityMultiplier,
            mrp: v.mrp,
            sellingPrice: v.sellingPrice,
            stockCount: v.stockCount,
            sortOrder: i,
          },
        });
      }
    }
  }
}

if (require.main === module) {
  seedZionaMart()
    .then(() => {
      console.log("Seeded ZionaMart stores and grocery catalog successfully.");
    })
    .catch((err) => {
      console.error("Failed to seed ZionaMart:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
