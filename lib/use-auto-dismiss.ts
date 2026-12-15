"use client";

import { useEffect, useRef } from "react";

export function useAutoDismiss(
  value: string | null,
  clear: () => void,
  delayMs = 2500,
): void {
  const clearRef = useRef(clear);

  useEffect(() => {
    clearRef.current = clear;
  }, [clear]);

  useEffect(() => {
    if (!value) return;
    const timeout = window.setTimeout(() => clearRef.current(), delayMs);
    return () => window.clearTimeout(timeout);
  }, [value, delayMs]);
}
