import { notFound } from "next/navigation";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";
import { canAccessOrder } from "@/lib/auth";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { getOrderById, getTenantBySlug } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: { shopSlug: string; orderId: string };
  searchParams?: { token?: string };
}) {
  const tenant = await getTenantBySlug(params.shopSlug);
  const order = await getOrderById(params.orderId);

  if (!tenant || !order || order.tenantSlug !== tenant.slug) {
    notFound();
  }

  const token = typeof searchParams?.token === "string" ? searchParams.token : null;
  if (
    !canAccessOrder({
      orderId: order.id,
      tenantSlug: tenant.slug,
      queryToken: token,
    })
  ) {
    notFound();
  }

  return (
    <OrderTrackingClient
      tenant={tenant}
      initialOrder={order}
      accessToken={token ?? undefined}
      razorpayEnabled={isRazorpayConfigured()}
    />
  );
}
