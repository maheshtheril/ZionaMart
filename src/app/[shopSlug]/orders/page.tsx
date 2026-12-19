import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ClipboardList } from "lucide-react";
import { getCustomerOrderIds } from "@/lib/auth";
import {
  getTenantBySlug,
  listOrdersForCustomerIds,
} from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function CustomerOrdersPage({
  params,
}: {
  params: { shopSlug: string };
}) {
  const tenant = await getTenantBySlug(params.shopSlug);
  if (!tenant) {
    notFound();
  }

  const customerOrderIds = getCustomerOrderIds();
  const orders = await listOrdersForCustomerIds(tenant.slug, customerOrderIds);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Link
            href={`/${tenant.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {tenant.businessName}
          </Link>
          <span className="text-xs font-bold text-slate-500">My Orders</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Your Orders at {tenant.businessName}
        </h1>

        {orders.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 text-base font-bold text-slate-800">
              No orders placed yet
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Place your first grocery order to track delivery live here.
            </p>
            <Link
              href={`/${tenant.slug}`}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: tenant.accentColor }}
            >
              Browse Storefront
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/${tenant.slug}/orders/${order.id}`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-lime-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {order.orderNumber}
                    </span>
                    <span className="rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800">
                      {order.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {order.items.length} items • {order.deliverySlotLabel}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-slate-900">
                      ₹{order.grandTotal}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {order.paymentMethod}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
