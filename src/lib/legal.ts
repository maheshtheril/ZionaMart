export interface LegalBusinessConfig {
  /** Exact legal / registered business name as per Razorpay KYC */
  legalBusinessName: string;
  /** Public storefront / brand name shown on this site */
  brandName: string;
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
 * Matches the Razorpay Individual Grocery account (MAHESH THERIL / ziona-mart.vercel.app).
 */
export const LEGAL_CONFIG: LegalBusinessConfig = {
  legalBusinessName: "MAHESH THERIL",
  brandName: "ZionaMart (Everything2U)",
  websiteUrl: "https://ziona-mart.vercel.app",
  phoneDisplay: "+91 6238 539510",
  phoneHref: "tel:+916238539510",
  supportEmail: "support@zaayasoft.com",
  grievanceOfficer: "Mahesh Theril",
  grievanceEmail: "maheshtheril25@gmail.com",
  businessAddress: "Theril House, Beypore North, Kozhikode, Kerala 673015, India",
  jurisdictionCityState: "Kozhikode, Kerala, India",
  supportHours: "Monday to Saturday, 9:00 AM – 8:00 PM IST",
  currencyLabel: "INR (₹)",
  lastUpdated: "December 21, 2026",
};

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refund & Cancellation Policy" },
  { href: "/shipping-policy", label: "Shipping & Delivery Policy" },
  { href: "/contact", label: "Contact Us" },
] as const;
