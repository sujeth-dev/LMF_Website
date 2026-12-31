# LMF implementation plan

Six phases, built from [LMF-FINAL-PLAN.md](LMF-FINAL-PLAN.md) ("the spec"; § numbers below refer to it). The spec wins over designs and older guides. The project owner's phase order wins over the spec's step order: dummy payments first, Razorpay after the portals and chat.

**Status:** Phase 1 built and tested locally; hosted checks remain. See [PROGRESS.md](PROGRESS.md).

## How to work

**Start of every session:** read PROGRESS.md, then this plan's current phase, then open items in DECISIONS.md. Take the next unticked task whose dependencies are met.

**Loop:** implement front end and back end together → lint, type-check, test, build → fix → tick the task here, update PROGRESS, TESTING and BUILD_LOG → commit → push at milestones → next task. If a task is blocked, log it and take an independent one.

**Definition of done, every phase**

- All tasks ticked; every acceptance criterion has a passing entry in TESTING.md.
- `lint`, `typecheck`, `test`, `build` pass, and earlier phases' regression checks still pass.
- Checked at 360, 768 and 1440 px, by keyboard, against the v5 design.
- No secrets in Git, no private route indexable, tracking files updated.
- Phase pushed, and its preview deployment opened and checked.

**Git:** commit each working feature, push after verification and always at phase end. Follow the README: no AI author, co-author or "generated with" lines.

## Architecture

| Area | Choice |
|---|---|
| App | Next.js App Router, TypeScript, on Vercel |
| Styling | v5 CSS tokens and classes carried over as shared styles plus React components; self-hosted Unbounded, Barlow, Archivo |
| Data | Supabase Postgres, Auth, Storage, SQL migrations, row-level security (RLS) on every table |
| Logic | Server actions and route handlers; privileged writes on the server only |
| Shared numbers | Postgres functions for days left, active clients, ending this week, weight lost (§11), used by portals and chat alike |
| Payments | One `PaymentProvider` interface: `dummy` (Phase 2), `razorpay` (Phase 5) |
| Chat | Supabase Edge Function with role-specific read-only tools (§8.5) |
| Tests | Vitest (unit), database tests for RLS, Playwright (end to end), axe (accessibility) |

```text
app/(public)  app/(checkout)  app/login  app/member  app/trainer  app/admin  app/api
components/   lib/{data,payments,auth,queries}   src/styles/   public/brand/
brand-masters/ (originals, not deployed)   docs/BRAND_GUIDELINES.md
supabase/{migrations,seed,functions,tests}   tests/{unit,e2e}
```

**Environments:** `local` and `preview` use a staging Supabase project with fake data. `production` uses its own project and keys.
**Site mode:** `SITE_MODE=coming-soon` keeps the landing page on production while previews run the full app, so production is never half-built.

---

## Preliminary milestone: landing page

- [x] Standalone `index.html` with the official logo and brand colours
- [x] Checked at 360, 768, 844 and 1440 px
- [x] Pushed to GitHub
- [x] Brand assets, design tokens and v5 component styles extracted; rules in docs/BRAND_GUIDELINES.md
- [x] Vercel project connected; first deployment succeeded
- [ ] Live URL opened and checked

---

## Phase 1: Foundation and public website

**Objective:** a complete public site matching v5, reading all business facts from the database and saving leads.
**Depends on:** go-ahead; Supabase staging project; Vercel connected. Pages and components can start on typed seed data without Supabase.

**Foundation**

- [x] Next.js, TypeScript, ESLint, Vitest, Playwright, GitHub Actions; `.env.example` with names only
- [x] Bring in the v5 page markup from the design artifact in §1, using the committed brand assets and styles; replace real people's names and results with placeholders before committing (DECISIONS D9)
- [x] Move the landing page into the app behind `SITE_MODE`, removing `public/index.html`; `vercel.json` now only names the framework
- [x] Shared styles and components: header, footer, pill, chip, card, steel band, plate edge, tape, carousel, before/after slider, form fields
- [x] Migrations for public tables: `branches`, `plans`, `faqs`, `trainers`, `legal_texts`, `leads`, with RLS; seed with clearly marked placeholders

**Pages**

- [x] Home, gym training, online coaching (with goal quiz), program page
- [x] Plans, about, locations, contact, composed from v5 components (no v5 page exists for these)
- [x] Health Disclaimer page with the exact §3.1 text; Terms & Conditions page marked "awaiting LMF text", not indexed
- [x] Settle red button and small red label contrast (brand guidelines, Open points)
- [x] Not-found and error pages

**Integrations**

- [x] Enquiry, "book a visit" and "Talk to a coach first" forms: server validation, rate limit, spam trap, saved to `leads` with the right source
- [ ] Google Maps for each branch, with a directions link that works without the map (built; the embedded map waits for an API key)
- [ ] WhatsApp links from one configured number (built; hidden until LMF gives the number)

**Hosted checks still to do**

- [ ] Add the Supabase values to Vercel, then open the preview and send one test enquiry
- [x] After merging, confirm production still shows the landing page

**Acceptance criteria**

- Every page works at all three widths and matches v5.
- Changing a price, timing or FAQ in the database changes the site with no code edit.
- Each form creates exactly one lead; anonymous users can create leads but never read them.
- Unconfirmed facts are absent or visibly placeholder on previews, and never on production.

**Tests:** form validation, RLS for anonymous users, page and link crawl, axe, visual comparison with v5.

---

## Phase 2: Authentication, dummy payments and onboarding

**Objective:** a visitor can choose a plan, accept the waiver, pay (dummy), log in and finish onboarding.
**Depends on:** Phase 1; Google OAuth client; SMS provider for real phone codes (test codes until then).

**Accounts and roles**

- [x] Migrations: `users`, `client_profiles`, `memberships`, `payments`, `discount_codes`, `waiver_acceptances`, checkout orders
- [x] Google sign-in and phone one-time code; roles `client`, `trainer`, `admin` set only by the server
- [x] Route guards for `/member`, `/trainer`, `/admin`; no-index on all private routes
- [x] Match first login to the paid order by verified email or phone; clear help path when nothing matches

**Checkout**

- [x] Choose plan → name, email, phone → order summary with discount code (§3)
- [x] Waiver on the order summary: exact §3.1 text, readable in full, checkbox never pre-ticked, Terms linked
- [x] Server rejects order creation without acceptance of the current waiver and terms versions
- [x] Save each acceptance with text versions and time; append-only for every role
- [x] Price and discount always calculated on the server

**Dummy payments**

- [x] `PaymentProvider` interface: create order, verify, handle event, refund
- [x] Dummy provider with success, failure and pending; goes through the same event handler Razorpay will use
- [x] Hard block: dummy provider refuses to run when the environment is production
- [x] Idempotent activation: one paid order gives one client, membership and payment
- [x] New plan, renewal (starts after the current end date) and upgrade, each with its own waiver acceptance

**Onboarding**

- [x] Mandatory first-login profile with all §3 questions and a separate health-data consent tick
- [x] Member pages blocked until `profile_complete`

**Hosted checks still to do**

- [ ] Sign in on a hosted preview with a real Google account (needs the OAuth client in Supabase and the secret key in Vercel)
- [ ] Sign in with a real text message (needs an SMS provider and DLT registration; a test number works before that)

**Acceptance criteria**

- The full §3 flow works end to end, using Google and using phone.
- No order can be created without waiver acceptance, including by calling the server directly.
- Failed and pending payments never activate a membership; repeated success events change nothing.
- With production settings, dummy payment endpoints are unavailable.

**Tests:** waiver bypass attempts, price tampering, duplicate events, discount limits, renewal dates in Indian time, account matching, role escalation attempts.

> Waiver records, versioning, renewals re-consent and the separate profile consent are **[Proposed]** in the spec. Built as the default, pending sign-off (DECISIONS A1).

---

## Phase 3: Client, trainer and admin portals

**Objective:** all portal pages in §5–7 working on real queries with enforced permissions.
**Depends on:** Phase 2; DECISIONS open items 3–6 (defaults used until answered).

**Shared**

- [x] Migrations: `workout_plans`, `check_ins`, `pending_actions`; one private storage bucket for photos and plan files (receipts are made on request, D33)
- [x] Shared number functions from §11, the only source for these figures
- [x] RLS for every table and bucket; portal layouts from v5 (online clients only, so no gym card or branch data)

**Client (4 pages):**

- [x] Dashboard · My plan · Progress (weekly check-in and chart) · Membership (renew, upgrade, history, invoices, profile)

**Trainer (5 pages, own clients only, no payment data):**

- [x] Dashboard · My clients and client detail · Plans upload · Check-ins (note, mark reviewed, backup entry) · Attendance and analytics

**Admin (8 pages):**

- [x] Overview with "needs you today" · Leads board and convert to client
- [x] Clients (assign trainer, pause, extend, deactivate) · Trainers (capacity)
- [x] Plans and pricing with discount codes · Payments (links, refunds, invoices; dummy provider)
- [x] Pending actions · Reports with filters, Excel and PDF export

**Scheduled work**

- [x] Check-in day reminder, missed check-in flag, plan end → lapsed lead after the agreed window (§9)

**Acceptance criteria**

- Every page and permission in §5, 6 and 7 is present and works.
- Tests prove no role can read or change another person's data, including files.
- The same figure is identical everywhere it appears.
- Payment links open LMF's order summary first, so the waiver applies.

**Tests:** an RLS matrix (role × table × action), §11 definitions at date boundaries, lead-to-lapsed lifecycle, one full workflow per role with test accounts, export contents.

---

## Phase 4: AI chat and system integration

**Objective:** a read-only assistant for all four user types whose facts match the site and dashboards.
**Depends on:** Phase 3; AI provider key; WhatsApp front-desk number (decision 9).

- [x] Migrations: `chat_sessions`, `chat_messages`; admin-only access; 90-day deletion **[Proposed]**
- [x] Edge Function: login and role check, rate limits (§8.5), health keywords to WhatsApp, streaming
- [x] Knowledge base built from `plans`, `branches`, `faqs`; refreshed when they change
- [x] Role tools as read-only database functions run with the user's own access, never the service key
- [x] Chat widget with View plans, Enquire, Renew and WhatsApp buttons; works when the AI is down
- [x] Visitor lead form (`source = chat`), submitted by the visitor and never by the AI
- [x] Privacy filter: injuries, health conditions and photos never sent to the model
- [ ] 50-question test set (§8.6), run on both candidate models; choose on accuracy and cost (written; needs the AI key to run)
- [ ] Cross-module pass: site, checkout, portals, leads and chat all consistent

**Acceptance criteria**

- All 12 safety questions pass; all visitor, member, trainer and admin answers match the site or dashboard.
- Chat has no write tools and returns nothing outside the user's own access.
- Rate limits hold when a visitor starts new sessions.

**Tests:** §8.6 set, prompt injection, cross-user requests, ambiguous names, stale price after an edit, provider outage.

---

## Phase 5: Razorpay, SEO and optimisation

**Objective:** real payments in test mode and a fast, findable, accessible site.
**Depends on:** Phase 4; Razorpay test keys; pause and refund rules (decision 3); invoice details (business name, address, tax status).

**Razorpay**

- [x] Razorpay provider behind the same interface; checkout, signature check on return
- [x] Webhooks: signature check, idempotency, out-of-order events, failure and refund events; webhook is the final source of truth
- [x] Server re-checks waiver acceptance before creating any Razorpay order
- [ ] New plan, renewal, upgrade, payment links, refunds, invoices, retry after failure (all built; the invoice needs the business name, address and tax status)
- [x] Isolation: production accepts only the Razorpay provider with live keys; test and dummy records cannot activate a production membership

**SEO and quality**

- [x] Titles, descriptions, canonicals, Open Graph images, sitemap, robots.txt
- [x] Structured data for gym branches and FAQs, confirmed facts only
- [x] Portals, checkout, login and previews not indexed; remove `noindex` from public pages only at launch
- [x] Images, fonts, bundles and caching; accessibility fixes

**Acceptance criteria**

- All Razorpay test-mode cases pass: success, failure, closed checkout, duplicate and forged webhook, changed price, renewal, refund.
- Mobile Lighthouse targets: performance 85+, accessibility, best practices and SEO 95+.
- Previews and private routes return no-index.

**Tests:** webhook replay and forgery, environment isolation, structured data validation, Lighthouse and axe on every public page.

---

## Phase 6: Final testing and production launch

**Objective:** a verified launch on LMF's domain with every launch blocker closed.
**Depends on:** Phase 5; DECISIONS launch blockers; production accounts in LMF's name.

- [ ] Full regression: every visitor, client, trainer and admin journey
- [ ] Security pass: RLS, storage, secrets, headers, rate limits, dependency audit
- [ ] Real devices: Android Chrome, iPhone Safari, desktop Chrome, Safari, Firefox, Edge
- [ ] AI test set and all payment cases re-run on the release build
- [ ] User acceptance by the LMF owner, one trainer and two or three members
- [ ] Real prices, branches, timings, photos and consented testimonials loaded; no placeholders left
- [ ] Ready-made workout and diet plans approved or replaced by an LMF trainer (D75)
- [ ] Waiver, Terms and required policy pages approved and published with version numbers
- [ ] Production Supabase, live Razorpay keys and webhook, SMS, domain, SSL, email records
- [ ] Error monitoring, uptime check, backups on, one restore and one rollback rehearsed
- [ ] Test accounts and data absent from production; `private.settings.allow_test_payments` is off there
- [ ] `SITE_MODE=full`, `noindex` removed, release tagged, smoke test with one small real payment refunded

**Acceptance criteria**

- Every launch blocker in DECISIONS.md is closed, with who approved it and when.
- LMF signs off in writing.
- A real payment and a real enquiry succeed in production.

**Tests:** full suite on the release build, production smoke test, daily checks for the first seven days.
