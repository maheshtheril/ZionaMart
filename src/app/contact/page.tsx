import type { Metadata } from "next";
import { Building2, Clock, Mail, MapPin, Phone, UserCheck } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: `Contact Us — ${LEGAL_CONFIG.legalBusinessName}`,
  description: `Contact details, Indian phone number, support email, and business information for ${LEGAL_CONFIG.legalBusinessName}.`,
};

export default function ContactPage() {
  return (
    <LegalPageShell
      title="Contact Us"
      subtitle={`Customer support and registered business details for ${LEGAL_CONFIG.brandName}`}
      currentPath="/contact"
    >
      <p>
        Need help with an order, payment, refund, or product inquiry on{" "}
        <strong>{LEGAL_CONFIG.brandName}</strong>? Reach out to{" "}
        <strong>{LEGAL_CONFIG.legalBusinessName}</strong> using any of the
        official channels below.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
            <Building2 className="h-4 w-4 text-lime-700" />
            Registered Business Name
          </div>
          <p className="mt-2 text-base font-bold text-slate-900">
            {LEGAL_CONFIG.legalBusinessName}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Storefront: {LEGAL_CONFIG.brandName} • Associated platform:{" "}
            <a
              href={LEGAL_CONFIG.parentWebsiteUrl}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-lime-700 underline"
            >
              {LEGAL_CONFIG.parentWebsiteName}
            </a>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
            <Phone className="h-4 w-4 text-lime-700" />
            Phone &amp; WhatsApp Support (India)
          </div>
          <p className="mt-2 text-base font-bold text-slate-900">
            <a href={LEGAL_CONFIG.phoneHref} className="hover:text-lime-700">
              {LEGAL_CONFIG.phoneDisplay}
            </a>
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {LEGAL_CONFIG.supportHours}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
            <Mail className="h-4 w-4 text-lime-700" />
            Email Support
          </div>
          <p className="mt-2 text-base font-bold text-slate-900">
            <a
              href={`mailto:${LEGAL_CONFIG.supportEmail}`}
              className="hover:text-lime-700"
            >
              {LEGAL_CONFIG.supportEmail}
            </a>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Typical response time: within 24 business hours.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
            <MapPin className="h-4 w-4 text-lime-700" />
            Operating Address
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900">
            {LEGAL_CONFIG.businessAddress}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            All prices and settlements in {LEGAL_CONFIG.currencyLabel}.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-lime-200 bg-lime-50/70 p-4">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-lime-900">
          <UserCheck className="h-4 w-4 text-lime-700" />
          Grievance Officer
        </div>
        <p className="mt-1.5 text-sm text-slate-700">
          <strong>{LEGAL_CONFIG.grievanceOfficer}</strong> —{" "}
          {LEGAL_CONFIG.legalBusinessName}
          <br />
          Email:{" "}
          <a
            href={`mailto:${LEGAL_CONFIG.grievanceEmail}`}
            className="font-semibold text-lime-800 underline"
          >
            {LEGAL_CONFIG.grievanceEmail}
          </a>{" "}
          • Phone:{" "}
          <a
            href={LEGAL_CONFIG.phoneHref}
            className="font-semibold text-lime-800 underline"
          >
            {LEGAL_CONFIG.phoneDisplay}
          </a>
        </p>
      </div>
    </LegalPageShell>
  );
}
