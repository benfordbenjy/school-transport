"use client";

import { useEffect, useState } from "react";

type DashboardError = {
  message: string;
  digest?: string | undefined;
} | null;

export default function DashboardError() {
  const [error, setError] = useState<DashboardError>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const msg = event.message || "Unknown error";

      if (
        msg.includes("ChunkLoadError") ||
        msg.includes("Loading chunk") ||
        msg.includes("dynamically imported module") ||
        msg.includes("Cannot read properties of undefined")
      ) {
        if (sessionStorage.getItem("dashboardErrorReloaded") !== "1") {
          sessionStorage.setItem("dashboardErrorReloaded", "1");
          window.location.reload();
        }
      } else {
        setError({ message: msg });
      }
    };

    window.addEventListener("error", handleError);

    return () => {
      window.removeEventListener("error", handleError);
    };
  }, []);

  if (!error) return null;

  return (
    <div className="min-h-screen bg-background p-8 md:p-10 text-foreground">
      <div className="max-w-2xl mx-auto text-center">
        <div className="w-16 h-16 rounded-full bg-line mx-auto mb-6 flex items-center justify-center">
          <svg
            className="h-8 w-8 text-muted"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-label="Error"
          >
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9 10.74 9 12v-5L12 1z" />
            <path d="M3 7v10c0 2.21 1.79 4 4 4h2c2.21 0 4-1.79 4-4V7L3 7z" />
            <path d="M7 3h10c2.21 0 4 1.79 4 4v10c0 2.21-1.79 4-4 4H7c-2.21 0-4-1.79-4-4V7c0-2.21 1.78-4 4-4z" />
          </svg>
        </div>

        <h2 className="text-2xl font-semibold text-foreground mb-2">Error</h2>

        <p className="text-sm text-muted mb-6">
          {error?.message || "This page couldn't load. Error digest is undefined."}
        </p>

        {error?.digest && (
          <p className="text-xs text-muted/60 mb-4">
            Error digest: {error.digest}
          </p>
        )}

        <button
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 font-medium text-white hover:bg-primary/90"
          aria-label="Retry"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-label="Retry"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Retry
        </button>

        <button
          onClick={() => {
            sessionStorage.setItem("dashboardErrorReloaded", "1");
            window.location.reload();
          }}
          className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-md border-2 border-line px-4 font-medium text-foreground hover:bg-background"
          aria-label="Full reload"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            aria-label="Reload"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 18 M6 12 18 12" />
          </svg>
          Full Reload
        </button>
      </div>
    </div>
  );
}