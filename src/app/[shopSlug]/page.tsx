import { notFound } from "next/navigation";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getCachedStorefrontData } from "@/lib/cached-storefront";

export const dynamic = "force-dynamic";

export default async function ShopStorefrontPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const { tenants, catalog } = await getCachedStorefrontData(
    params.shopSlug,
    false
  );
  if (!catalog) {
    notFound();
  }

  return (
    <StorefrontClient
      tenant={catalog.tenant}
      allTenants={tenants}
      products={catalog.products}
      totalCount={catalog.totalCount}
      hasMore={catalog.hasMore}
    />
  );
}
