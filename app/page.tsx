import type { Metadata } from "next";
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
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import type { SubscriptionPlanRow } from "@/types/database";

export const metadata: Metadata = {
  title: `${SITE_NAME} - School transport fees, M-Pesa and parent SMS`,
  description: SITE_TAGLINE,
};

export default async function LandingPage() {
  let plans: SubscriptionPlanRow[] = [];
  let isAuthenticated = false;

  try {
    const supabase = await createClient();
    const [plansResult, userResult] = await Promise.all([
      supabase
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("price_kes", { ascending: true }),
      supabase.auth.getUser(),
    ]);
    plans = plansResult.data ?? [];
    isAuthenticated = Boolean(userResult.data.user);
  } catch {
    plans = [];
  }

  return (
    <>
      <LandingNavbar isAuthenticated={isAuthenticated} />
      <main>
        <HeroSection />
        <BeforeAfterSection />
        <FeaturesSection />
        <HowItWorksSection />
        <AutomationSection />
        <PricingSection plans={plans} />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </>
  );
}
