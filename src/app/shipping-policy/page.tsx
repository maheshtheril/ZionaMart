import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: `Shipping & Delivery Policy — ${LEGAL_CONFIG.legalBusinessName}`,
  description: `Local grocery shipping, express delivery slots, and store pickup policy for ${LEGAL_CONFIG.brandName}.`,
};

export default function ShippingPolicyPage() {
  return (
    <LegalPageShell
      title="Shipping & Delivery Policy"
      subtitle={`Delivery slots, service areas, and INR shipping fees for ${LEGAL_CONFIG.brandName}`}
      currentPath="/shipping-policy"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          1. Service Area &amp; Store Fulfillment
        </h2>
        <p>
          <strong>{LEGAL_CONFIG.brandName}</strong> (operated by{" "}
          <strong>{LEGAL_CONFIG.legalBusinessName}</strong>) fulfills grocery
          and daily essential orders locally from our neighborhood store hub in{" "}
          <strong>{LEGAL_CONFIG.businessAddress}</strong> and serviceable
          nearby pincodes shown on the storefront.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          2. Delivery Modes &amp; Timelines
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Express Delivery:</strong> Delivered within approximately{" "}
            <strong>25–45 minutes</strong> of order confirmation, subject to
            slot availability and local traffic/weather conditions.
          </li>
          <li>
            <strong>Scheduled Time Slots:</strong> Choose a convenient same-day
            or next-day morning/evening delivery window at checkout.
          </li>
          <li>
            <strong>Store Pickup:</strong> Select the Store Pickup option at
            checkout to collect your packed order directly from the store with
            zero delivery fee.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          3. Delivery Charges (in INR)
        </h2>
        <p>
          All delivery fees are displayed clearly in{" "}
          <strong>{LEGAL_CONFIG.currencyLabel}</strong> before you pay:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Minimum Order Value:</strong> ₹149
          </li>
          <li>
            <strong>Standard Delivery Fee:</strong> ₹29 for orders below ₹499
          </li>
          <li>
            <strong>Free Delivery:</strong> Orders of ₹499 and above qualify for
            free local delivery (or ₹0 for Store Pickup).
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          4. Order Tracking &amp; Delivery Support
        </h2>
        <p>
          After placing an order, you can track real-time packing and dispatch
          updates on the Order Tracking page. If your delivery is delayed or you
          need to coordinate directions, contact{" "}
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
