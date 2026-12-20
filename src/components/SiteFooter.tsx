import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { LEGAL_CONFIG, LEGAL_LINKS } from "@/lib/legal";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Business Identity */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-700 text-base font-black text-white">
                🛒
              </div>
              <div>
                <p className="text-sm font-extrabold text-slate-900">
                  {LEGAL_CONFIG.brandName}
                </p>
                <p className="text-xs font-semibold text-lime-800">
                  Operated by {LEGAL_CONFIG.legalBusinessName}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Online grocery &amp; daily essentials storefront powered by{" "}
              <a
                href={LEGAL_CONFIG.parentWebsiteUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-slate-700 underline underline-offset-2 hover:text-lime-700"
              >
                {LEGAL_CONFIG.parentWebsiteName}
              </a>{" "}
              ({LEGAL_CONFIG.legalBusinessName}). All product prices and
              delivery charges are listed in{" "}
              <strong className="text-slate-700">
                {LEGAL_CONFIG.currencyLabel}
              </strong>
              .
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-lime-700" />
              Secure INR Payments via Razorpay &amp; UPI
            </div>
          </div>

          {/* Policies & Compliance Links */}
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Policies &amp; Support
            </h2>
            <ul className="mt-3 space-y-2 text-xs font-medium">
              {LEGAL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-lime-700 hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Business &amp; Contact Details
            </h2>
            <p className="text-xs font-bold text-slate-800">
              {LEGAL_CONFIG.legalBusinessName}
            </p>
            <div className="space-y-1.5 text-xs">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-700" />
                <span>{LEGAL_CONFIG.businessAddress}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-lime-700" />
                <a
                  href={LEGAL_CONFIG.phoneHref}
                  className="font-semibold text-slate-800 hover:text-lime-700"
                >
                  {LEGAL_CONFIG.phoneDisplay}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-lime-700" />
                <a
                  href={`mailto:${LEGAL_CONFIG.supportEmail}`}
                  className="font-semibold text-slate-800 hover:text-lime-700"
                >
                  {LEGAL_CONFIG.supportEmail}
                </a>
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              Support hours: {LEGAL_CONFIG.supportHours}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-5 text-[11px] text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {LEGAL_CONFIG.legalBusinessName}. All
            rights reserved.
          </p>
          <p>
            Prices in {LEGAL_CONFIG.currencyLabel} • Grievance Officer:{" "}
            {LEGAL_CONFIG.grievanceOfficer} ({LEGAL_CONFIG.grievanceEmail})
          </p>
        </div>
      </div>
    </footer>
  );
}
