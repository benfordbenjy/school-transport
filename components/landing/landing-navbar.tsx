"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bus,
  LayoutDashboard,
  LogIn,
  Menu,
  X,
} from "lucide-react";
import { SITE_NAME, SITE_NAV_ITEMS } from "@/lib/site";
import { cn } from "@/lib/utils";

export function LandingNavbar({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 bg-card/90 backdrop-blur-sm transition-colors",
        scrolled ? "border-b border-line" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-paid text-white">
            <Bus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            {SITE_NAME}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Landing">
          {SITE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.href}
                href={item.href}
                className="flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-muted hover:bg-background hover:text-foreground"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-white hover:bg-foreground/90"
            >
              <LayoutDashboard className="h-4 w-4" />
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <LogIn className="h-4 w-4" />
                Log In
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-foreground px-4 text-sm font-medium text-white hover:bg-foreground/90"
              >
                Start Free Trial
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((previous) => !previous)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="flex h-12 w-12 items-center justify-center rounded-md text-foreground hover:bg-background lg:hidden"
        >
          {open ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line bg-card px-4 pb-4 lg:hidden">
          <nav className="flex flex-col py-2" aria-label="Landing mobile">
            {SITE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-medium text-foreground hover:bg-background"
                >
                  <Icon className="h-4 w-4 text-muted" aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
          </nav>
          <div className="space-y-2 pt-2">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-foreground text-sm font-medium text-white"
              >
                <LayoutDashboard className="h-4 w-4" />
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-line text-sm font-medium text-foreground"
                >
                  <LogIn className="h-4 w-4" />
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-foreground text-sm font-medium text-white"
                >
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
