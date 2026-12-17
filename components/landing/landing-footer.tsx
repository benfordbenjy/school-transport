import Link from "next/link";
import { Bus, Mail, MapPin, Phone } from "lucide-react";
import {
  SITE_CONTACT,
  SITE_NAME,
  SITE_NAV_ITEMS,
  SITE_TAGLINE,
  SITE_WHATSAPP_DISPLAY,
  SITE_WHATSAPP_URL,
} from "@/lib/site";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

export function LandingFooter() {
  return (
    <footer className="landing-footer">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <span className="landing-logo flex h-9 w-9 items-center justify-center rounded-lg">
                <Bus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-base font-extrabold tracking-tight text-white">
                {SITE_NAME}
              </span>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#cbd5e1]">
              {SITE_TAGLINE}
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#cbd5e1]">
              <li className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.email}
              </li>
              <li className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.phone}
              </li>
              <li className="flex items-center gap-1.5">
                <WhatsAppIcon className="h-3.5 w-3.5" />
                <a
                  href={SITE_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  WhatsApp {SITE_WHATSAPP_DISPLAY}
                </a>
              </li>
              <li className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.location}
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm">
            <div>
              <p className="landing-footer-heading text-xs font-extrabold tracking-wide uppercase">
                Product
              </p>
              <ul className="mt-2 space-y-1.5">
                {SITE_NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="text-[#cbd5e1] hover:text-white"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="landing-footer-heading text-xs font-extrabold tracking-wide uppercase">
                Operators
              </p>
              <ul className="mt-2 space-y-1.5">
                <li>
                  <Link
                    href="/login"
                    className="text-[#cbd5e1] hover:text-white"
                  >
                    Log in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/signup"
                    className="text-[#cbd5e1] hover:text-white"
                  >
                    Create account
                  </Link>
                </li>
                <li>
                  <a
                    href={SITE_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#cbd5e1] hover:text-white"
                  >
                    WhatsApp support
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-white/10 pt-4 text-xs text-[#94a3b8]">
          © {new Date().getFullYear()} {SITE_NAME}. {SITE_CONTACT.location}.
        </p>
      </div>
    </footer>
  );
}
