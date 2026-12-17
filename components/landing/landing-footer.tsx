import Link from "next/link";
import { Bus, Mail, MapPin, Phone } from "lucide-react";
import { SITE_CONTACT, SITE_NAME, SITE_NAV_ITEMS, SITE_TAGLINE } from "@/lib/site";

export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-card">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-paid text-white">
                <Bus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                {SITE_NAME}
              </span>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">{SITE_TAGLINE}</p>
            <ul className="mt-3 space-y-1 text-xs text-muted">
              <li className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.email}
              </li>
              <li className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.phone}
              </li>
              <li className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE_CONTACT.location}
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                Product
              </p>
              <ul className="mt-2 space-y-1.5">
                {SITE_NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="text-muted hover:text-foreground"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                Operators
              </p>
              <ul className="mt-2 space-y-1.5">
                <li>
                  <Link
                    href="/login"
                    className="text-muted hover:text-foreground"
                  >
                    Log in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/signup"
                    className="text-muted hover:text-foreground"
                  >
                    Create account
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-line pt-4 text-xs text-muted">
          © {new Date().getFullYear()} {SITE_NAME}. {SITE_CONTACT.location}.
        </p>
      </div>
    </footer>
  );
}
