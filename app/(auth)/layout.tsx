import type { ReactNode } from "react";
import { BrandLogo } from "@/components/icons/brand-logo";
import { SITE_NAME } from "@/lib/site";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center overflow-x-clip px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <BrandLogo className="h-10 w-10" />
        <div>
          <p className="text-base font-extrabold tracking-tight text-foreground">
            {SITE_NAME}
          </p>
          <p className="text-xs text-muted">Transport provider workspace</p>
        </div>
      </div>
      {children}
    </div>
  );
}
