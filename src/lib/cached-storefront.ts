import { unstable_cache } from "next/cache";
import { getStoreCatalogPage, listTenants } from "./store-repository";

/**
 * Caches initial storefront SSR payload across requests so `/` and `/[shopSlug]`
 * respond quickly (avoiding repeated cross-region DB round-trips on crawlers/HEAD checks).
 */
export const getCachedStorefrontData = unstable_cache(
  async (preferredSlug: string, allowFallback = true) => {
    const [tenants, preferredCatalog] = await Promise.all([
      listTenants(),
      getStoreCatalogPage({ slug: preferredSlug, page: 1, pageSize: 40 }),
    ]);

    if (preferredCatalog || !allowFallback) {
      return { tenants, catalog: preferredCatalog };
    }

    const fallbackSlug = tenants[0]?.slug;
    if (!fallbackSlug || fallbackSlug === preferredSlug) {
      return { tenants, catalog: null };
    }

    const fallbackCatalog = await getStoreCatalogPage({
      slug: fallbackSlug,
      page: 1,
      pageSize: 40,
    });

    return { tenants, catalog: fallbackCatalog };
  },
  ["storefront-initial-data-v1"],
  { revalidate: 300, tags: ["storefront-catalog"] }
);
