"use client";

import { useState } from "react";
import { Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/section-card";

const endpoints = [
  { label: "STK Push", path: "/api/safaricom/stk-push" },
  { label: "STK Callback", path: "/api/safaricom/stk-callback" },
  { label: "C2B Confirmation", path: "/api/safaricom/c2b-confirmation" },
];

export function DarajaCallbacksCard({
  appOrigin,
  hasCallbackSecret,
}: {
  appOrigin: string;
  hasCallbackSecret: boolean;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function copy(path: string) {
    try {
      await navigator.clipboard.writeText(`${appOrigin}${path}`);
      setCopied(path);
      setError(null);
    } catch {
      setError("Could not copy. Select the URL and copy it manually.");
    }
  }

  return (
    <SectionCard
      title="Daraja callback URLs"
      description="Register these HTTPS URLs in your M-Pesa Daraja portal."
      icon={Link2}
    >
      <div className="space-y-3">
        {endpoints.map((endpoint) => (
          <div
            key={endpoint.path}
            className="rounded-md border border-line px-3 py-2"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-foreground">
                {endpoint.label}
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void copy(endpoint.path)}
              >
                <Copy className="h-3.5 w-3.5" />
                {copied === endpoint.path ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="mt-1 font-mono text-[11px] break-all text-muted">
              {appOrigin}
              {endpoint.path}
            </p>
          </div>
        ))}
        {hasCallbackSecret ? (
          <p className="text-xs leading-5 text-muted">
            Append{" "}
            <code className="rounded bg-background px-1 font-mono">
              ?key=&lt;MPESA_CALLBACK_SECRET&gt;
            </code>{" "}
            when registering the callback URLs so only Daraja can post to them.
          </p>
        ) : (
          <p className="text-xs leading-5 text-muted">
            Set{" "}
            <code className="rounded bg-background px-1 font-mono">
              MPESA_CALLBACK_SECRET
            </code>{" "}
            in Vercel to protect these endpoints, then append{" "}
            <code className="rounded bg-background px-1 font-mono">
              ?key=...
            </code>{" "}
            to the URLs.
          </p>
        )}
        {error ? <p className="text-xs text-overdue">{error}</p> : null}
      </div>
    </SectionCard>
  );
}
