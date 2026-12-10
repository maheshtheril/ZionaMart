import { notFound } from "next/navigation";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getStoreCatalog, listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function ShopStorefrontPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const catalog = await getStoreCatalog(params.shopSlug);
  if (!catalog) {
    notFound();
  }

  return (
    <StorefrontClient
      tenant={catalog.tenant}
      allTenants={await listTenants()}
      products={catalog.products}
    />
  );
}
