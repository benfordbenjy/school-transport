"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bus,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";
import { SITE_NAME, SITE_NAV_ITEMS } from "@/lib/site";
import { cn } from "@/lib/utils";

const linkBase =
  "flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all";
const linkIdle =
  "text-[#5a6478] hover:bg-[#3b6cf414] hover:text-[#0a1020] hover:shadow-[0_0_14px_rgba(59,108,244,0.2)]";
const linkActive =
  "bg-[#3b6cf41f] text-[#2563eb] shadow-[0_0_18px_rgba(59,108,244,0.35)]";

export function LandingNavbar({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = SITE_NAV_ITEMS.map((item) => ({
      href: item.href,
      element: document.querySelector<HTMLElement>(item.href),
    })).filter(
      (entry): entry is { href: string; element: HTMLElement } =>
        entry.element !== null,
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const match = sections.find(
          (section) => section.element === visible.target,
        );
        if (match) setActiveHref(match.href);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0.1, 0.5] },
    );
    for (const section of sections) observer.observe(section.element);
    return () => observer.disconnect();
  }, []);

  return (
    <header
      className={cn(
        "landing-nav sticky top-0 z-50 transition-shadow",
        scrolled && "landing-nav-scrolled",
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2"
        >
          <span className="landing-logo flex h-9 w-9 items-center justify-center rounded-lg">
            <Bus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-[#0a1020]">
            {SITE_NAME}
          </span>
        </Link>

        <div className="hidden items-center gap-2 lg:flex">
          <div className="flex items-center gap-1 rounded-full border border-[#3b6cf426] bg-[#3b6cf40d] p-1">
            {SITE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={activeHref === item.href ? "true" : undefined}
                  className={cn(
                    linkBase,
                    activeHref === item.href ? linkActive : linkIdle,
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
            {!isAuthenticated ? (
              <Link href="/login" className={cn(linkBase, linkIdle)}>
                Log In
              </Link>
            ) : null}
          </div>

          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="landing-btn-primary inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
            >
              <LayoutDashboard className="h-4 w-4" />
              Open Dashboard
            </Link>
          ) : (
            <Link
              href="/signup"
              className="landing-btn-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold"
            >
              Start Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((previous) => !previous)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="flex h-12 w-12 items-center justify-center rounded-md text-[#0a1020] hover:bg-[#f4f7fc] lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[rgba(15,23,42,0.07)] bg-white px-4 pb-4 lg:hidden">
          <nav className="flex flex-col py-2" aria-label="Landing mobile">
            {SITE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={activeHref === item.href ? "true" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-semibold",
                    activeHref === item.href
                      ? "bg-[#3b6cf41f] text-[#2563eb]"
                      : "text-[#0a1020] hover:bg-[#f4f7fc]",
                  )}
                >
                  <Icon className="h-4 w-4 text-[#5a6478]" aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
          </nav>
          <div className="space-y-2 pt-2">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="landing-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
              >
                <LayoutDashboard className="h-4 w-4" />
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex h-12 w-full items-center justify-center rounded-lg border border-[rgba(15,23,42,0.12)] bg-white text-sm font-semibold text-[#0a1020]"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="landing-btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold"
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
