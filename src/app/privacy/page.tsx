import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: `Privacy Policy — ${LEGAL_CONFIG.legalBusinessName}`,
  description: `Privacy Policy for ${LEGAL_CONFIG.brandName}, operated by ${LEGAL_CONFIG.legalBusinessName}.`,
};

export default function PrivacyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      subtitle={`How ${LEGAL_CONFIG.legalBusinessName} collects, uses, and protects your data`}
      currentPath="/privacy"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          1. Information We Collect
        </h2>
        <p>
          When you browse or place an order on{" "}
          <strong>{LEGAL_CONFIG.brandName}</strong> (operated by{" "}
          <strong>{LEGAL_CONFIG.legalBusinessName}</strong>), we collect only
          the information necessary to fulfill your grocery order:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Recipient name and Indian mobile / WhatsApp number.</li>
          <li>
            Delivery address, street/area, landmark, and pincode (including
            optional GPS-assisted reverse geocoding if you choose to detect your
            location).
          </li>
          <li>
            Order details, chosen delivery slot, and payment verification status.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          2. Payment Data Security (Razorpay)
        </h2>
        <p>
          We do <strong>not</strong> store your card numbers, CVV, bank login
          credentials, or UPI PINs on our servers. All online payments are
          processed securely over TLS/SSL encryption by{" "}
          <strong>Razorpay Software Private Limited</strong> in compliance with
          PCI-DSS and RBI guidelines. We store only Razorpay order IDs, payment
          IDs, and payment status for order verification and reconciliation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          3. How We Use Your Information
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>To pack, dispatch, and deliver your grocery orders on time.</li>
          <li>
            To provide order status updates, customer support, and refund
            processing.
          </li>
          <li>
            To comply with applicable Indian tax, invoicing, and legal
            obligations under the Information Technology Act and Digital
            Personal Data Protection Act (DPDPA).
          </li>
        </ul>
        <p>
          We never sell, rent, or trade your personal information to third-party
          advertisers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          4. Cookies &amp; Local Storage
        </h2>
        <p>
          We use essential browser storage and signed session cookies solely to
          remember your shopping basket, saved delivery address, and recent
          order tracking access on your device.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          5. Data Retention &amp; Your Rights
        </h2>
        <p>
          Order and billing records are retained as required for tax and audit
          compliance. You may request correction or deletion of your contact
          details by emailing{" "}
          <a
            href={`mailto:${LEGAL_CONFIG.supportEmail}`}
            className="font-semibold text-lime-700 underline"
          >
            {LEGAL_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900">
          6. Grievance Officer
        </h2>
        <p>
          In accordance with the Information Technology Act, 2000 and DPDPA
          rules, you may contact our Grievance Officer:
        </p>
        <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          <strong>Name:</strong> {LEGAL_CONFIG.grievanceOfficer} (
          {LEGAL_CONFIG.legalBusinessName})
          <br />
          <strong>Email:</strong> {LEGAL_CONFIG.grievanceEmail} /{" "}
          {LEGAL_CONFIG.supportEmail}
          <br />
          <strong>Phone:</strong> {LEGAL_CONFIG.phoneDisplay}
          <br />
          <strong>Location:</strong> {LEGAL_CONFIG.businessAddress}
        </p>
      </section>
    </LegalPageShell>
  );
}
