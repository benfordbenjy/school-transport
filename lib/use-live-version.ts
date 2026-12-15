"use client";

import { useEffect, useState } from "react";
import { onPaymentsChanged } from "@/lib/events";

export function useLiveVersion(): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((current) => current + 1);
    const unsubscribe = onPaymentsChanged(bump);
    window.addEventListener("focus", bump);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", bump);
    };
  }, []);

  return version;
}
