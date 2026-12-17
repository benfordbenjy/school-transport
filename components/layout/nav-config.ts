import {
  CreditCard,
  Home,
  MessageSquareText,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/children", label: "Children", icon: Users },
  { href: "/sms-logs", label: "SMS Logs", icon: MessageSquareText },
  { href: "/plans", label: "Plans & Billing", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const bottomNavItems: NavItem[] = navItems.filter(
  (item) => item.href !== "/plans",
);

export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
