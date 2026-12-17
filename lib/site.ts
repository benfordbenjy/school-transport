import {
  CreditCard,
  HelpCircle,
  Layers,
  MessageSquareText,
  Route,
  type LucideIcon,
} from "lucide-react";

export interface SiteNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navItems: SiteNavItem[] = [
  { href: "#features", label: "Features", icon: Layers },
  { href: "#how-it-works", label: "How It Works", icon: Route },
  { href: "#automation", label: "M-Pesa & SMS", icon: MessageSquareText },
  { href: "#pricing", label: "Pricing", icon: CreditCard },
  { href: "#faq", label: "FAQ", icon: HelpCircle },
];

export const siteConfig = {
  name: "SchoolTransport Pay",
  rawBrandInput: "schooltransport pay",
  shortName: "STP",
  tagline:
    "Fee collection, M-Pesa reconciliation and parent SMS for Kenyan school transport operators.",
  description:
    "M-Pesa Paybill & Till auto-reconciliation, automated SMS receipts and overdue reminders, and zero parent logins - built for Kenyan school shuttle operators.",
  whatsappDisplay: "0759 644 487",
  whatsappE164: "254759644487",
  whatsappUrl:
    "https://wa.me/254759644487?text=" +
    encodeURIComponent(
      "Hello SchoolTransport Pay support, I need help with my account.",
    ),
  siteUrl:
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : "https://localhost:3000"),
  contact: {
    email: "hello@example.com",
    phone: "+254 700 000 000",
    location: "Nairobi, Kenya",
  },
  navItems,
};

export const SITE_NAME = siteConfig.name;
export const SITE_TAGLINE = siteConfig.tagline;
export const SITE_DESCRIPTION = siteConfig.description;
export const SITE_CONTACT = siteConfig.contact;
export const SITE_NAV_ITEMS = siteConfig.navItems;
export const SITE_WHATSAPP_URL = siteConfig.whatsappUrl;
export const SITE_WHATSAPP_DISPLAY = siteConfig.whatsappDisplay;
export const SITE_URL = siteConfig.siteUrl;
