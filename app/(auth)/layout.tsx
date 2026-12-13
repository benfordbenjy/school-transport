import type { ReactNode } from "react";
import { Bus } from "lucide-react";
import { operator } from "@/lib/dummy-data";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-paid text-white">
          <Bus className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">
            {operator.businessName}
          </p>
          <p className="text-xs text-muted">Transport provider workspace</p>
        </div>
      </div>
      {children}
      <p className="mt-6 max-w-sm text-center text-xs leading-5 text-muted">
        For transport providers only. Parents do not log in here; they receive
        M-Pesa requests and SMS updates from the operator.
      </p>
    </div>
  );
}
