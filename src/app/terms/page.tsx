import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/LegalPageShell";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${LEGAL_CONFIG.legalBusinessName}`,
  description: `Terms and Conditions for ${LEGAL_CONFIG.brandName}, operated by ${LEGAL_CONFIG.legalBusinessName}.`,
};

export default function TermsPage() {
  return (
    <LegalPageShell
      title="Terms & Conditions"
      subtitle={`Governing your use of ${LEGAL_CONFIG.brandName} (${LEGAL_CONFIG.websiteUrl})`}
      currentPath="/terms"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">1. Overview</h2>
        <p>
          This website ({LEGAL_CONFIG.websiteUrl}) and online ordering
          storefront <strong>{LEGAL_CONFIG.brandName}</strong> is operated by{" "}
          <strong>{LEGAL_CONFIG.legalBusinessName}</strong> (associated with{" "}
          <a
            href={LEGAL_CONFIG.parentWebsiteUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.parentWebsiteName}
          </a>
          ). By accessing or placing an order on this platform, you agree to be
          bound by these Terms &amp; Conditions and all applicable laws of
          India.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          2. Products, Availability &amp; INR Pricing
        </h2>
        <p>
          All groceries, staples, household goods, and daily essentials listed
          on {LEGAL_CONFIG.brandName} are priced in{" "}
          <strong>Indian Rupees ({LEGAL_CONFIG.currencyLabel})</strong>,
          inclusive of applicable GST unless stated otherwise. Delivery fees and
          minimum order thresholds are displayed transparently on the storefront
          and checkout summary prior to payment.
        </p>
        <p>
          Product images are for illustration purposes. Weight and packaging of
          loose staples, fresh fruits, and vegetables may vary slightly within
          standard retail tolerances.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          3. Ordering &amp; Payments
        </h2>
        <p>
          Customers may place orders without creating an account by providing a
          valid name, Indian mobile number, and delivery address. Online
          payments are processed securely via{" "}
          <strong>Razorpay</strong> (UPI, Cards, NetBanking, Wallets) or
          supported UPI / Cash on Delivery options shown at checkout.
        </p>
        <p>
          Orders are confirmed upon successful submission or payment
          verification. {LEGAL_CONFIG.legalBusinessName} reserves the right to
          cancel an order in the event of stock unavailability, pricing error,
          or unserviceable delivery location, with a full refund processed for
          any prepaid amount.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          4. Cancellations, Refunds &amp; Delivery
        </h2>
        <p>
          Order cancellations, returns, and delivery timelines are governed by
          our{" "}
          <Link
            href="/refund-policy"
            className="font-semibold text-lime-700 underline"
          >
            Refund &amp; Cancellation Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/shipping-policy"
            className="font-semibold text-lime-700 underline"
          >
            Shipping &amp; Delivery Policy
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          5. User Responsibilities
        </h2>
        <p>
          You agree to provide accurate delivery address, pincode, and phone
          contact details so our delivery team can reach you. You agree not to
          misuse the website, submit fraudulent orders, or attempt unauthorized
          access to store operations.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          6. Governing Law &amp; Jurisdiction
        </h2>
        <p>
          These Terms &amp; Conditions are governed by the laws of India. Any
          disputes arising from orders or use of this platform shall be subject
          to the exclusive jurisdiction of the courts in{" "}
          <strong>{LEGAL_CONFIG.jurisdictionCityState}</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          7. Contact Information
        </h2>
        <p>
          For any questions regarding these Terms, contact{" "}
          <strong>{LEGAL_CONFIG.legalBusinessName}</strong> at{" "}
          <a
            href={LEGAL_CONFIG.phoneHref}
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.phoneDisplay}
          </a>{" "}
          or{" "}
          <a
            href={`mailto:${LEGAL_CONFIG.supportEmail}`}
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
