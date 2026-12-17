const steps = [
  {
    title: "Register your operation",
    description:
      "Add routes and vans, then register children and their parents - or import your existing list from CSV in seconds.",
  },
  {
    title: "Connect M-Pesa",
    description:
      "Enter your Paybill or Buy Goods Till details once. Parents keep paying the same way they always have.",
  },
  {
    title: "Let the follow-up run itself",
    description:
      "Payments reconcile automatically, receipts and reminders go out by SMS, and the pickup checklist keeps boarding calm.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 md:px-8 md:py-14"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-bold tracking-wide text-[#2563eb] uppercase">
          How it works
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0a1020] md:text-3xl">
          Set up once, then get on with the route
        </h2>
      </div>

      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="landing-card rounded-2xl p-5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3b6cf4] text-xs font-bold text-white">
              {index + 1}
            </span>
            <h3 className="mt-3 text-base font-extrabold tracking-tight text-[#0a1020]">
              {step.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-[#5a6478]">
              {step.description}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
