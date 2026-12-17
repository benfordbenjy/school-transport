import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/icons/brand-logo";
import { SITE_NAME, SITE_WHATSAPP_DISPLAY, SITE_WHATSAPP_URL } from "@/lib/site";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

export function AuthCardLayout({
  variant,
  title,
  subtitle,
  children,
  footer,
}: {
  variant: "operator" | "admin";
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-center gap-2.5">
          {variant === "admin" ? (
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-paid text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : (
            <BrandLogo className="h-10 w-10" />
          )}
          <span className="text-lg font-extrabold tracking-tight text-foreground">
            {SITE_NAME}
          </span>
        </div>

        <div className="rounded-xl border border-line bg-card p-6 md:p-8">
          {variant === "admin" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Platform Admin
            </span>
          ) : null}
          <h1
            className={
              variant === "admin"
                ? "mt-3 text-xl font-semibold tracking-tight text-foreground"
                : "text-2xl font-semibold tracking-tight text-foreground"
            }
          >
            {title}
          </h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>

        {footer ? (
          <div className="mt-4 text-center text-sm text-muted">{footer}</div>
        ) : null}

        {variant === "operator" ? (
          <p className="mt-4 text-center text-xs text-muted">
            Need help?{" "}
            <a
              href={SITE_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-paid hover:underline"
            >
              <WhatsAppIcon className="h-3 w-3" />
              WhatsApp {SITE_WHATSAPP_DISPLAY}
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}
