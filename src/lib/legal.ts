export interface LegalBusinessConfig {
  /** Exact legal / registered business name as per Razorpay KYC */
  legalBusinessName: string;
  /** Public storefront / brand name shown on this site */
  brandName: string;
  /** Parent / approved primary website on the same Razorpay account */
  parentWebsiteName: string;
  parentWebsiteUrl: string;
  /** This storefront's live URL */
  websiteUrl: string;
  /** Indian customer support phone number */
  phoneDisplay: string;
  phoneHref: string;
  /** Support email IDs */
  supportEmail: string;
  grievanceOfficer: string;
  grievanceEmail: string;
  /** Registered business location / address (update street line in one place if needed) */
  businessAddress: string;
  jurisdictionCityState: string;
  supportHours: string;
  currencyLabel: string;
  lastUpdated: string;
}

/**
 * Single source of truth for Razorpay business, contact, and policy details.
 * Matches the Razorpay Individual account (MAHESH THERIL / zionapos.store).
 * When you switch to your own bank / Razorpay account later, update only this file.
 */
export const LEGAL_CONFIG: LegalBusinessConfig = {
  legalBusinessName: "MAHESH THERIL",
  brandName: "ZionaMart (Everything2U)",
  parentWebsiteName: "ZionaPOS (ZaayaSoft Technologies)",
  parentWebsiteUrl: "https://www.zionapos.store",
  websiteUrl: "https://ziona-mart.vercel.app",
  phoneDisplay: "+91 6238 539510",
  phoneHref: "tel:+916238539510",
  supportEmail: "support@zaayasoft.com",
  grievanceOfficer: "Mahesh Theril",
  grievanceEmail: "maheshtheril25@gmail.com",
  businessAddress: "Kozhikode (Calicut), Kerala 673001, India",
  jurisdictionCityState: "Kozhikode, Kerala, India",
  supportHours: "Monday to Saturday, 9:00 AM – 8:00 PM IST",
  currencyLabel: "INR (₹)",
  lastUpdated: "December 20, 2026",
};

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refund & Cancellation Policy" },
  { href: "/shipping-policy", label: "Shipping & Delivery Policy" },
  { href: "/contact", label: "Contact Us" },
] as const;
