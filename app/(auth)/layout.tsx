import type { ReactNode } from "react";
import { BrandLogo } from "@/components/icons/brand-logo";
import { SITE_NAME } from "@/lib/site";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center overflow-x-clip px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <BrandLogo className="h-11 w-11" />
        <p className="text-lg font-extrabold tracking-tight text-foreground">
          {SITE_NAME}
        </p>
        <p className="text-xs text-muted">Transport provider workspace</p>
      </div>
      {children}
    </div>
  );
}
