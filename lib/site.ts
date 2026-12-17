import {
  CreditCard,
  HelpCircle,
  Layers,
  MessageSquareText,
  Route,
  type LucideIcon,
} from "lucide-react";

export const SITE_NAME = "School Transport";
export const SITE_TAGLINE =
  "Fee collection, M-Pesa reconciliation and parent SMS for Kenyan school transport operators.";

export const SITE_CONTACT = {
  email: "hello@example.com",
  phone: "+254 700 000 000",
  location: "Nairobi, Kenya",
};

export interface SiteNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const SITE_NAV_ITEMS: SiteNavItem[] = [
  { href: "#features", label: "Features", icon: Layers },
  { href: "#how-it-works", label: "How It Works", icon: Route },
  { href: "#automation", label: "M-Pesa & SMS", icon: MessageSquareText },
  { href: "#pricing", label: "Pricing", icon: CreditCard },
  { href: "#faq", label: "FAQ", icon: HelpCircle },
];
