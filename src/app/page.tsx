import { notFound } from "next/navigation";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getStoreCatalog, listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tenants = await listTenants();
  const fallbackSlug = tenants[0]?.slug ?? "everything2u";
  const catalog =
    (await getStoreCatalog("everything2u")) ??
    (await getStoreCatalog(fallbackSlug));

  if (!catalog) {
    notFound();
  }

  return (
    <StorefrontClient
      tenant={catalog.tenant}
      allTenants={tenants}
      products={catalog.products}
    />
  );
}
