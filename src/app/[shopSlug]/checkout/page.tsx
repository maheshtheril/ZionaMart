import { notFound } from "next/navigation";
import { CheckoutClient } from "@/components/CheckoutClient";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { getStoreCatalog } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const catalog = await getStoreCatalog(params.shopSlug);
  if (!catalog) {
    notFound();
  }

  return (
    <CheckoutClient
      tenant={catalog.tenant}
      slots={catalog.slots}
      razorpayEnabled={isRazorpayConfigured()}
    />
  );
}
