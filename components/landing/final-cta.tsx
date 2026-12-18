import { ArrowRight, LogIn } from "lucide-react";

export function FinalCtaSection({ trialDays }: { trialDays: number }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <div className="landing-cta rounded-3xl px-5 py-10 text-center md:px-10 md:py-14">
        <h2 className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">
          Ready to stop chasing fees?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#94a3b8]">
          Start a {trialDays}-day free trial, register your routes and let M-Pesa and SMS
          handle the follow-up.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <a
            href="/signup"
            className="landing-btn-light inline-flex h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
          >
            Start Free Trial
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/login"
            className="landing-btn-outline-light inline-flex h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
          >
            <LogIn className="h-4 w-4" />
            Log In
          </a>
        </div>
      </div>
    </section>
  );
}
