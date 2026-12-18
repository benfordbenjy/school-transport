import type { Metadata } from "next";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { BeforeAfterSection } from "@/components/landing/before-after";
import { FeaturesSection } from "@/components/landing/features-section";
import { HowItWorksSection } from "@/components/landing/how-it-works";
import { AutomationSection } from "@/components/landing/automation-section";
import { PricingSection } from "@/components/landing/pricing-section";
import { FaqSection } from "@/components/landing/faq-section";
import { FinalCtaSection } from "@/components/landing/final-cta";
import { LandingFooter } from "@/components/landing/landing-footer";
import { createClient } from "@/lib/supabase/server";
import {
  SITE_DESCRIPTION,
  SITE_WHATSAPP_DISPLAY,
  SITE_WHATSAPP_URL,
} from "@/lib/site";
import type { SubscriptionPlanRow } from "@/types/database";

export const metadata: Metadata = {
  title: "School transport fees, M-Pesa & parent SMS",
  description: SITE_DESCRIPTION,
};

export default async function LandingPage() {
  let plans: SubscriptionPlanRow[] = [];
  let isAuthenticated = false;
  let trialDays = 30;

  try {
    const supabase = await createClient();
    const [plansResult, userResult, settingsResult] = await Promise.all([
      supabase
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("price_kes", { ascending: true }),
      supabase.auth.getUser(),
      supabase
        .from("platform_settings")
        .select("trial_days")
        .eq("id", 1)
        .maybeSingle(),
    ]);
    plans = plansResult.data ?? [];
    isAuthenticated = Boolean(userResult.data.user);
    trialDays = settingsResult.data?.trial_days ?? 30;
  } catch {
    plans = [];
  }

  return (
    <div className="landing-theme flex min-h-full flex-1 flex-col">
      <link
        href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800&display=swap"
        rel="stylesheet"
      />
      <LandingNavbar isAuthenticated={isAuthenticated} />
      <main className="flex-1">
        <HeroSection trialDays={trialDays} />
        <BeforeAfterSection />
        <FeaturesSection />
        <HowItWorksSection />
        <AutomationSection />
        <PricingSection plans={plans} trialDays={trialDays} />
        <FaqSection />
        <FinalCtaSection trialDays={trialDays} />
      </main>
      <LandingFooter />
      <a
        href={SITE_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`WhatsApp support ${SITE_WHATSAPP_DISPLAY}`}
        className="fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-[#0a1020] shadow-lg transition-colors hover:bg-[#f4f7fc] md:w-auto md:gap-2 md:px-4"
      >
        <WhatsAppIcon className="h-5 w-5" />
        <span className="hidden text-sm font-semibold md:inline">
          WhatsApp support
        </span>
      </a>
    </div>
  );
}
