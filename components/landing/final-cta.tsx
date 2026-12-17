import Link from "next/link";
import { ArrowRight, LogIn } from "lucide-react";

export function FinalCtaSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <div className="rounded-2xl bg-foreground px-5 py-10 text-center md:px-10 md:py-14">
        <h2 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
          Ready to stop chasing fees?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-white/70">
          Start a 14-day free trial, register your routes and let M-Pesa and SMS
          handle the follow-up.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/signup"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-medium text-foreground hover:bg-white/90"
          >
            Start Free Trial
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-white/20 px-5 text-sm font-medium text-white hover:bg-white/10"
          >
            <LogIn className="h-4 w-4" />
            Log In
          </Link>
        </div>
      </div>
    </section>
  );
}
