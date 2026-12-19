import { notFound } from "next/navigation";
import { StoreOrdersDeskClient } from "@/components/StoreOrdersDeskClient";
import { getStaffSession } from "@/lib/auth";
import { getTenantBySlug, listOrdersForTenant } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function StoreOrdersPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const tenant = await getTenantBySlug(params.shopSlug);
  if (!tenant) {
    notFound();
  }

  const isAuthenticated = Boolean(getStaffSession(tenant.slug));
  const orders = isAuthenticated ? await listOrdersForTenant(tenant.slug) : [];

  return (
    <StoreOrdersDeskClient
      tenant={tenant}
      initialOrders={orders}
      initialAuthenticated={isAuthenticated}
    />
  );
}
