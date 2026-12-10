import { notFound } from "next/navigation";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";
import { getOrderById, getTenantBySlug } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  params,
}: {
  params: { shopSlug: string; orderId: string };
}) {
  const tenant = await getTenantBySlug(params.shopSlug);
  const order = await getOrderById(params.orderId);

  if (!tenant || !order || order.tenantSlug !== tenant.slug) {
    notFound();
  }

  return <OrderTrackingClient tenant={tenant} initialOrder={order} />;
}
