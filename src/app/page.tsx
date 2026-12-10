import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Layers,
  MapPin,
  Smartphone,
  Star,
  Store,
} from "lucide-react";
import { listTenants } from "@/lib/store-repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tenants = await listTenants();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-lime-700 text-xl text-white shadow-sm">
              🛒
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                ZionaMart
              </h1>
              <p className="text-xs text-slate-500">
                Multi-Store Online Grocery • Powered by ZionaPOS
              </p>
            </div>
          </div>

          <Link
            href="/sri-lakshmi"
            className="inline-flex items-center gap-1.5 rounded-xl bg-lime-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-lime-800"
          >
            Open Pilot Store
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Intro Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-lime-950 p-6 text-white shadow-xl sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-400/15 px-3 py-1 text-xs font-bold text-lime-300">
            <Layers className="h-3.5 w-3.5" />
            1 Codebase • Multiple Independent Shop Owners
          </span>
          <h2 className="mt-4 max-w-3xl text-2xl font-extrabold tracking-tight sm:text-4xl">
            Turn traditional provisional stores into modern online delivery
            brands.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
            Each shop owner gets their own branded storefront URL, local pincode
            delivery slots, independent pricing, UPI QR checkout, and incoming
            order desk — ready to connect to your{" "}
            <strong className="text-white">ZionaPOS</strong> inventory & GST
            engine.
          </p>

          <div className="mt-6 grid gap-3 text-xs sm:grid-cols-3">
            <div className="flex items-start gap-2 rounded-2xl bg-white/10 p-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
              <div>
                <p className="font-bold">Weight & Pack Variants</p>
                <p className="mt-0.5 text-slate-300">
                  Loose rice/dal (500g, 1kg, 5kg) & packaged FMCG mapped to
                  ZionaPOS units.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-2xl bg-white/10 p-3.5">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
              <div>
                <p className="font-bold">Installable Mobile PWA</p>
                <p className="mt-0.5 text-slate-300">
                  Customers install directly from browser or QR code on Android
                  & iOS.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-2xl bg-white/10 p-3.5">
              <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
              <div>
                <p className="font-bold">UPI, COD & Monthly Khata</p>
                <p className="mt-0.5 text-slate-300">
                  Built for trusted high-class neighborhood stores & regular
                  households.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Onboarded Demo Shops */}
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                Live Multi-Tenant Storefronts
              </h3>
              <p className="text-xs text-slate-500">
                Click any store below to preview how each shop owner gets a
                separate branded app experience.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {tenants.map((t, index) => (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: t.accentColor }}
                    >
                      {index === 0 ? "Pilot Store #1" : `Tenant #${index + 1}`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {t.rating}
                    </span>
                  </div>

                  <h4 className="mt-3 text-lg font-extrabold text-slate-900">
                    {t.businessName}
                  </h4>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {t.areaLabel}, {t.city}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {t.tagline}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-1">
                      {t.expressMinutes}m Express
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-1">
                      Min ₹{t.minOrderAmount}
                    </span>
                    {t.supportsKhata && (
                      <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">
                        Khata Enabled
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                  <Link
                    href={`/${t.slug}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95"
                    style={{ backgroundColor: t.accentColor }}
                  >
                    <Store className="h-4 w-4" />
                    Open Customer Storefront
                  </Link>
                  <Link
                    href={`/${t.slug}/store-orders`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    Open Shop Owner Order Desk
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
