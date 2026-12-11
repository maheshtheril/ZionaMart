import { notFound } from "next/navigation";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getStoreCatalogPage, listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function ShopStorefrontPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const catalog = await getStoreCatalogPage({
    slug: params.shopSlug,
    page: 1,
    pageSize: 40,
  });
  if (!catalog) {
    notFound();
  }

  return (
    <StorefrontClient
      tenant={catalog.tenant}
      allTenants={await listTenants()}
      products={catalog.products}
      totalCount={catalog.totalCount}
      hasMore={catalog.hasMore}
    />
  );
}
