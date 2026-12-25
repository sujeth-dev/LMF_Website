# Decisions, assumptions and approvals

Order of authority: the project owner's instructions → LMF-FINAL-PLAN.md ("the spec") → v5 design → brand guidelines → the older "develop, test and deploy" guide.

## Decided

| ID | Decision | Why |
|---|---|---|
| D1 | Six phases: dummy payments in Phase 2, Razorpay in Phase 5 | Owner's instruction; replaces the spec's step 2 ordering |
| D2 | Portals cover online clients only | Spec §1. The v5 member and trainer screens show gym members, branches and session logs; keep their look, drop that content |
| D3 | Login is Google or phone code | Spec §3. The v5 login screen shows email or mobile code, so it needs a Google button and no email code |
| D4 | Role and table names follow the spec (`client`, `leads`, `users`) | The older guide uses `member`, `enquiries`, `profiles` |
| D5 | Chat runs in a Supabase Edge Function; the AI never writes leads | Spec §8. The older guide has a server route and lets the AI save enquiries |
| D6 | Renewals are one-time payments the client starts; no auto-renewal | The spec describes a Renew button only; the older guide's subscriptions are not carried over |
| D7 | `SITE_MODE` keeps the landing page on production until launch, while previews show the full app | Always deployable, never half-built in public |
| D8 | Landing page is `noindex` and shows only name, city, services and the phone number from the brand guidelines | Founding year, branches, timings and prices are unconfirmed |
| D9 | v5 page source is not committed as is | The repo is public and the mock-ups name real people with results and reviews, while consent is still pending. Brand assets are fine |
| D10 | Commits use the repository owner's identity, with no AI attribution | README rule |
| D11 | Original brand files live in `brand-masters/`, outside `public/` | Keeps masters separate from web versions and off the website |
| D12 | Only `public/` is served; the landing page moved there | Vercel treats `public/` as the site root, and asset paths stay the same in Next.js |

## Assumptions to confirm

Used as defaults so work can continue.

| ID | Question | Default used | Affects |
|---|---|---|---|
| A1 | Sign off the spec's **[Proposed]** items: waiver records and versions, server check, re-consent on renewals, separate health consent, extra tables, chat limits, chat privacy and log deletion, shared definitions | Build as proposed | Phases 1–4 |
| A2 | Does a paid sign-up wait for admin approval? §3 gives access after payment; §7 lists sign-ups to approve | Access is immediate; approval covers the check and trainer assignment | Phases 2–3 |
| A3 | v5 has five online programs with three lengths each; the spec's `plans` table has no program | Add a program field, so one program and length is one plan | Phase 1 |
| A4 | v5 shows gym prices and a "book a visit" form; the spec's plans are online only | Gym prices use the same source, marked `gym` and not purchasable; visits are saved as leads with their interest and branch | Phase 1 |
| A5 | Plans, about, locations, contact, checkout, onboarding, progress, trainer plans, check-ins, analytics and chat have no v5 page | Compose from v5 components, review on preview | Phases 1–4 |
| A6 | Checkout must exist before a membership does | Add a checkout order record; `payments` links to the membership after success | Phase 2 |
| A7 | Reports need ratings and cancellations, but no table holds them | Add a cancelled state; leave ratings out until LMF says how they are collected | Phase 3 |
| A8 | Razorpay activation usually needs privacy and refund pages; the spec lists only the disclaimer and terms | Plan the page slots; LMF supplies the text | Phases 1, 6 |

## Open decisions from the spec (§12)

| # | Decision | Default until answered | Needed by |
|---|---|---|---|
| 1 | Real online plan prices | Marked placeholders | **Launch** |
| 2 | Founding year, one or two branches, logo red rule | Not shown as fact; logo red stays inside the logo | **Launch** |
| 3 | Pause and refund rules | Requests go to admin; no policy shown | **Launch**, ideally Phase 3 |
| 4 | Trainers see their own performance numbers? | Own totals only | Phase 3 |
| 5 | Lapse window | 14 days | Phase 3 |
| 6 | Free consultation; who assigns the trainer | Free call; admin assigns | Phase 3 |
| 7 | Client counts by branch | Online total only | Phase 4 |
| 8 | AI model | Test the spec's two candidates | Phase 4 |
| 9 | WhatsApp number for handoffs | None; setting left empty | Phase 1 links, Phase 4 chat |
| 10 | Terms & Conditions text | Page marked "awaiting text" | **Launch** |
| 11 | Legal review; under-18s | 18+ only | **Launch** |

**Also needed from LMF before launch:** real photos, coach names and bios, written testimonial consent, confirmed timings, invoice and tax details, privacy and refund text, domain, and ownership of the Razorpay, Supabase, Vercel and SMS accounts. Phone codes in India need sender and template (DLT) registration, so start that early.
