"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { TestMpesaModal } from "./test-mpesa-modal";

export function TestMpesaButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-md border border-line bg-card px-3 text-xs font-medium text-foreground hover:bg-background md:h-10"
      >
        <FlaskConical className="h-4 w-4 text-paid" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>Test M-Pesa</span>
      </button>
      {open ? <TestMpesaModal onClose={() => setOpen(false)} /> : null}
    </>
  );
}
