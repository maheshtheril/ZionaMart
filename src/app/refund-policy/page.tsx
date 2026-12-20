import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: `Refund & Cancellation Policy — ${LEGAL_CONFIG.legalBusinessName}`,
  description: `Refund, return, and order cancellation policy for ${LEGAL_CONFIG.brandName}, operated by ${LEGAL_CONFIG.legalBusinessName}.`,
};

export default function RefundPolicyPage() {
  return (
    <LegalPageShell
      title="Refund & Cancellation Policy"
      subtitle={`Order cancellations, quality returns, and refund timelines at ${LEGAL_CONFIG.brandName}`}
      currentPath="/refund-policy"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          1. Order Cancellation Policy
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Before Packing / Dispatch:</strong> You can cancel your
            order free of charge while its status is <strong>Placed</strong>{" "}
            (before the store begins packing) by calling us at{" "}
            <a
              href={LEGAL_CONFIG.phoneHref}
              className="font-semibold text-lime-700 underline"
            >
              {LEGAL_CONFIG.phoneDisplay}
            </a>{" "}
            or emailing{" "}
            <a
              href={`mailto:${LEGAL_CONFIG.supportEmail}`}
              className="font-semibold text-lime-700 underline"
            >
              {LEGAL_CONFIG.supportEmail}
            </a>{" "}
            with your Order Number.
          </li>
          <li>
            <strong>Once Out for Delivery:</strong> Express grocery orders that
            have already been packed or dispatched cannot be cancelled in
            transit, except in the event of missing, damaged, or wrong items
            upon delivery.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          2. Returns &amp; Replacements
        </h2>
        <p>
          Because groceries and fresh produce are perishable, please inspect
          your order at delivery and report any issue promptly:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Perishable items (Fruits, Vegetables, Dairy, Bakery):</strong>{" "}
            Eligible for immediate replacement or full refund if reported within{" "}
            <strong>24 hours</strong> of delivery for spoilage, damage, or
            quality issues.
          </li>
          <li>
            <strong>Packaged staples &amp; household goods:</strong> Eligible
            for return, replacement, or refund within <strong>48 hours</strong>{" "}
            of delivery if damaged, expired, leaked, or incorrect, provided the
            item is unopened and in original packaging.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          3. Refund Processing Timeline
        </h2>
        <p>
          Once your cancellation or return is approved by{" "}
          <strong>{LEGAL_CONFIG.legalBusinessName}</strong>:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Online Payments (Razorpay — UPI / Cards / NetBanking):</strong>{" "}
            Refunds are initiated within <strong>24–48 hours</strong> and
            credited back to your original payment source within{" "}
            <strong>5–7 business days</strong>, depending on your bank or UPI
            provider.
          </li>
          <li>
            <strong>Cash on Delivery (COD):</strong> Eligible refunds are
            settled via UPI bank transfer or instant store replacement as agreed
            with you.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          4. How to Request a Refund
        </h2>
        <p>
          Share your Order Number and a brief note (plus a photo if an item was
          damaged) via phone at{" "}
          <a
            href={LEGAL_CONFIG.phoneHref}
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.phoneDisplay}
          </a>{" "}
          or email{" "}
          <a
            href={`mailto:${LEGAL_CONFIG.supportEmail}`}
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.supportEmail}
          </a>{" "}
          during {LEGAL_CONFIG.supportHours}.
        </p>
      </section>
    </LegalPageShell>
  );
}
