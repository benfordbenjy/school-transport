# School Transport

Operator-only school transport management app for Kenyan shuttle and school van owners. Operators register parents and their children, manage routes and payments, and send M-Pesa reminders and receipts by SMS through HashBack.

## Stack

- Next.js App Router with TypeScript
- Tailwind CSS
- Lucide icons (`lucide-react`)
- Supabase (`@supabase/supabase-js`, `@supabase/ssr`) for Postgres, Auth, and RLS
- HashBack SMS (`https://api.hashback.co.ke/`)

## Commands

- `npm run dev` - dev server at http://localhost:3000
- `npm run build` - production build
- `npm run lint` - ESLint
- `npx tsc --noEmit` - type check

## Strict rules for every stage

### 1. TypeScript everywhere

Write all pages, UI components, hooks, utilities, database models, and `/app/api` route handlers in TypeScript (`.ts` and `.tsx`) with shared types in `types/index.ts`. Keep `tsconfig.json` clean and ensure `npx tsc --noEmit` passes with zero errors at every stage.

### 2. Operator-only platform (no parent logins)

Only transport operators/providers can create accounts and log in. Never build parent login pages, parent portals, or parent auth accounts. Parents exist strictly as contact records registered by the operator alongside their children, interacting only via M-Pesa payments and HashBack SMS messages.

### 3. Supabase for everything

Use Supabase PostgreSQL and Supabase Auth for all data persistence, operator sessions, and multi-tenant isolation via Row Level Security (RLS).

### 4. Exclusive SMS provider (HashBack)

Use HashBack (`hashback.co.ke` / HashSMS REST API at `https://api.hashback.co.ke/`) exclusively for all overdue payment reminders and successful payment SMS receipts. Support `HASHBACK_MODE=sandbox` (log payloads locally without spending credits) and `HASHBACK_MODE=live` (send real SMS via the `API_KEY` header).

### 5. Natural human-crafted responsive UI (desktop & mobile)

Design a fully responsive web app that works seamlessly on desktop/laptop screens and mobile phones. On desktop (`md:` and up), use a clean left navigation sidebar, multi-column KPI cards, and wide scannable tables/grids. On mobile (`< md`), adapt smoothly into a sticky bottom navigation bar, single-column cards, and 48px minimum touch targets. Make it look like a real human engineer built it for Kenyan shuttle owners, never AI-generated. Avoid purple/indigo gradients, neon dark modes, glassmorphism, and clutter.

Palette:

- Background: warm off-white `#FAF9F6`
- Cards: crisp white `#FFFFFF` with 1px border `#E5E7EB`
- Text: charcoal `#18181B`
- Paid/Cleared: forest green `#15803D`
- Partial/Due Soon: warm amber `#D97706`
- Overdue: brick red `#DC2626`
- Use tabular numbers for KES amounts
- Text inputs use the shared field components; textareas never show a resize handle (the shared `Textarea` uses `resize-none`)

### 6. Localhost ready and mandatory stop rule

Every stage must compile and run cleanly on `http://localhost:3000`. At the end of EVERY stage, list the exact localhost URLs and test steps, then STOP completely and ask the user for clarification/approval before starting the next stage.

### 7. Stage completion and deployment protocol

At the end of EVERY stage, before reporting results:

1. Run `npx tsc --noEmit` and `npm run build` (production build) and fix every error.
2. Stage and commit the work with a conventional message (e.g. `feat(stage-2): ...`).
3. Push to the connected GitHub repository (`git push`) to trigger the Vercel deployment.
4. Wait for the live Vercel deployment to finish and verify it (deployment status via Vercel CLI or dashboard, and the live URL responds).
5. Only then report the stage results, list test steps, and STOP for user approval before the next stage.

## Environment

Copy `.env.local.example` to `.env.local` and fill in real values. Never commit secrets.

Google sign-in uses Google Identity Services in the browser and exchanges the ID token with Supabase (`signInWithIdToken`), so `NEXT_PUBLIC_GOOGLE_CLIENT_ID` must be set to the same Web OAuth Client ID configured in Supabase → Authentication → Providers → Google. No redirect through `supabase.co` is used for Google sign-in; `/auth/callback` remains for email password-recovery links.

## Before final production

- Replace the placeholder HashBack values with real ones: `HASHBACK_API_KEY`, `HASHBACK_SENDER_ID`, and set `HASHBACK_MODE=live` in Vercel (keep `sandbox` while testing). Remind the user to do this before the final production release.
- Re-enable email confirmation with a real SMTP provider before production (Supabase Auth → Email). It may stay off during development to avoid the built-in email rate limit, but production must have it on. Always remind the user of this before the final production release.
- Before enabling live M-Pesa Daraja webhooks, set the Daraja credentials on the payment method and `MPESA_CALLBACK_SECRET` in Vercel, then register the callback URLs shown in Settings with Daraja.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

`next dev` restores this block if you remove it. Commit it with your changes to keep the working tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Landing page theme

The public landing page (/) deliberately mirrors the exact color palette and navigation styling of https://www.biasharaerp.com/ (tokens are scoped under .landing-theme in pp/globals.css: navy #060b18 / #0f1729 / #162033, surface #f4f7fc, alt surface #e8eef8, text #0a1020, muted #5a6478, primary blue #3b6cf4, deep blue #2563eb, cyan #22d3ee, emerald #10b981, amber #f59e0b, rose #f43f5e, footer gradient #0f172a -> #1e3a8a -> #0b1528). The daylight-only palette rule applies to the authenticated operator and admin apps, not to the public landing page.
