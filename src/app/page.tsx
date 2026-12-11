import { notFound } from "next/navigation";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getStoreCatalogPage, listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tenants = await listTenants();
  const fallbackSlug = tenants[0]?.slug ?? "everything2u";
  const catalog =
    (await getStoreCatalogPage({ slug: "everything2u", page: 1, pageSize: 40 })) ??
    (await getStoreCatalogPage({ slug: fallbackSlug, page: 1, pageSize: 40 }));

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
