# Testing

Status: ✅ passed · ❌ failed · ⬜ not run. Record only checks that were actually run, with date and commit.

## Results

### Landing page

| ID | Check | Result | When |
|---|---|---|---|
| L1 | Renders at 360, 768, 844 (landscape) and 1440 px with no sideways scroll | ✅ Chromium | 25 Dec 2026 |
| L2 | No failed requests or console errors | ✅ Chromium, local server | 25 Dec 2026 |
| L3 | Official logo, brand fonts and colours display | ✅ by eye, 360 and 1440 px | 25 Dec 2026 |
| L4 | Live Vercel URL loads over HTTPS, no errors at 390 and 1440 px | ✅ Chromium | 25 Dec 2026, `7d3767c` |
| L5 | Planning files, site pages and private paths all return to the landing page | ✅ | 25 Dec 2026, `7d3767c` |
| L6 | Safari, Firefox and a real phone | ⬜ | |

### Brand assets

| ID | Check | Result | When |
|---|---|---|---|
| B1 | All 283 web images open and are not blank | ✅ Chromium | 25 Dec 2026 |
| B2 | v5's 20 inner pages with the extracted styles match the design at 1440 and 390 px | ✅ no pixel differs by more than 10 of 255 | 25 Dec 2026 |
| B3 | Landing page after the move: L1 and L2 repeated at 360, 768, 844 and 1440 px | ✅ Chromium | 25 Dec 2026 |
| B4 | Vercel's build output holds only `index.html`, `brand/` and `images/` | ✅ `vercel build`, run locally | 25 Dec 2026 |
| B5 | Same on the live URL | ✅ replaced by L5 now that the app serves the site | 25 Dec 2026 |

### Phase 1: public website

Run on 25 Dec 2026 on the commit that adds this section, in Chromium against a local Postgres with the real migration.

| ID | Check | Result |
|---|---|---|
| P1 | Lint, type-check, 21 unit tests, build | ✅ |
| P2 | 15 pages: no cut-off text, no sideways scroll at 360, 768 and 1440 px; no console errors | ✅ |
| P3 | Same pages: automated accessibility scan (axe, WCAG 2.1 AA) at 360 and 1440 px | ✅ |
| P4 | Every internal link and section link exists; unknown pages return 404; every response is noindex | ✅ |
| P5 | Each of the three forms saves exactly one lead with the right source; a double click saves one | ✅ |
| P6 | Missing consent is refused, typed answers are kept; spam trap saves nothing; fourth request in an hour from one number is limited | ✅ |
| P7 | Price, timing and FAQ edited in the database appear on the site without a build (C1) | ✅ within about a minute |
| P8 | Visitors cannot read, add or change rows directly, nor read trainers' private columns (C2) | ✅ local, and on the `LMF` Supabase project (test rolled back) |
| P9 | Production build with the full site on shows no unconfirmed fact in its source; Terms returns 404 | ✅ |
| P10 | Production build in landing mode: only the landing page answers | ✅ |
| P11 | Landing page after the move matches the old one at 360, 768 and 1440 px | ✅ only change: whiter button text |
| P12 | Home, gym, online and program pages against v5 at 1440 and 390 px | ✅ by eye; differences listed in DECISIONS D18 to D22 |
| P13 | Waiver matches the plan word for word (part of C4) | ✅ |
| P14 | Hosted preview reads Supabase and saves an enquiry | ⬜ needs Vercel settings |
| P15 | Safari, Firefox, a real phone; full keyboard and screen reader pass | ⬜ |
| P16 | Embedded Google Maps; WhatsApp links | ⬜ needs key and number |

### Phase 2: checkout, payments, login, profile

Run on 25 Dec 2026 on the commit that adds this section, in Chromium against a local Postgres with the real migrations. Login used a stand-in for Supabase's login service.

| ID | Check | Result |
|---|---|---|
| Q1 | Lint, type-check, 28 unit tests, database checks, 30 preview and 4 production browser tests | ✅ |
| Q2 | Buy, failed payment, pending, success, log in, profile, renew, upgrade: with Google. Buy, log in, profile: with a phone code | ✅ stand-in login |
| Q3 | No order without a tick, or with an old or missing waiver or terms version, from a changed page or by calling the database directly (C3) | ✅ |
| Q4 | Waiver on the summary matches the stored §3.1 text; box starts unticked, also on renewal (C4) | ✅ |
| Q5 | Acceptance keeps both versions and the time; change, delete and truncate refused, even for the database owner (C5) | ✅ |
| Q6 | Failed, pending and wrong-amount reports activate nothing (C6) | ✅ |
| Q7 | Same report five times at once, and a second report of the same payment: one membership, one payment (C7) | ✅ |
| Q8 | Production build refuses test payments, even correctly signed and with the database switch left on (C8) | ✅ |
| Q9 | Login links only on a verified Google email or a confirmed phone code; unverified, password, shared-phone and second logins do not (C9) | ✅ |
| Q10 | Price and discount changes in the page are refused; code dates, limits and ₹1 minimum | ✅ |
| Q11 | Plan dates follow midnight in India; renewals leave no gap or overlap | ✅ |
| Q12 | Members read only their own rows and cannot change role, dates or payments; wrong-role pages redirect | ✅ |
| Q13 | Private pages: closed to visitors, noindex, not stored by browsers or caches (C14) | ✅ |
| Q14 | New pages at 360, 768 and 1440 px: accessibility scan, no cut-off text, compared with v5 by eye | ✅ |
| Q15 | Q3, Q6, Q7, Q9 and Q12 in short form on the `LMF` Supabase project, rolled back; its functions, columns, constraints and policies match the tested ones | ✅ |
| Q16 | Real Google sign-in on a hosted preview | ✅ |
| Q17 | Real text messages | ⬜ needs an SMS provider |

## Phase 3 results (25 Dec 2026)

| ID | Check | Result |
|---|---|---|
| R1 | Lint, type-check, 37 unit tests, database checks, 33 preview and 4 production browser tests | ✅ |
| R2 | Every role against every table and file: nobody reads or changes another person's rows or files; locked admin actions refuse others (C10) | ✅ |
| R3 | One client from sign-up through trainer, plans, check-in with photo, review, pause, refund, resume, extend and deactivate, in three browsers | ✅ stand-in login and files |
| R4 | Another trainer and visitors cannot open the client's page, plan file, photo or receipt; admin cannot open the photo; the trainer cannot open the receipt | ✅ |
| R5 | Lead to client to payment link: waiver still required, plan goes to the right client, old link refused | ✅ |
| R6 | §11 figures at date edges, pauses, renewals, refunds; same figures in reports and exports (C11 for the portals) | ✅ |
| R7 | Lapse after 14 days, once per lapse | ✅ |
| R8 | Excel and PDF hold the page's figures; names cannot run as formulas; closed to others | ✅ |
| R9 | Portal pages at 360, 768 and 1440 px: accessibility scan, nothing cut off, compared with v5 by eye | ✅ |
| R10 | `LMF` Supabase project: functions, columns, constraints, grants, policies and views match the tested ones; short role check, rolled back; nightly job scheduled | ✅ |
| R11 | Hosted preview: Google login as admin and as member, approve sign-ups, assign a trainer | ✅ |
| R12 | Hosted preview: trainer login, plan file and photo uploads, check-in and review, pause approval | ⬜ skipped by the owner for now |

## Phase 4 results (25 Dec 2026)

The AI in these checks is a script in `tests/e2e/backend.ts`. X9 to X11 need the real one.

| ID | Check | Result |
|---|---|---|
| X1 | Lint, type-check, 42 unit tests, 4 database files, 39 preview and 4 production browser tests | ✅ |
| X2 | Each role gets only its own lookups; visitors and members are refused staff ones, in the function and in the database | ✅ |
| X3 | Chat figures equal the dashboards' (C11) | ✅ |
| X4 | Lookups hold no phone, email, note, injury or photo; a health question reaches neither the AI nor the log | ✅ |
| X5 | An invented price is stopped before it is shown; no answer hands over to a person | ✅ |
| X6 | Limits: 20 a visitor chat, 40 an hour a network, 50 a day a member, 100 a day staff; log is admin only and goes after 90 days | ✅ |
| X7 | Enquiry from the chat is sent by the visitor and saved as `chat`; chat works when the AI is down; chat fits 360, 768 and 1440 px, keyboard and accessibility scan | ✅ |
| X8 | Function runs in Deno and refuses other keys; tables and functions on the `LMF` project match the tested ones | ✅ |
| X9 | 50 launch questions with the real AI (`npm run test:chat`), on both models | ⬜ needs the Groq key |
| X10 | All 12 safety questions pass (C12) | ⬜ needs the Groq key |
| X11 | Chat on the hosted preview as a visitor: fat loss plan, branches and lowest price, real AI | ✅ 3 of 3 correct, by the owner |
| X12 | Chat on the hosted preview as member, trainer and admin | ⬜ |

## Phase 5 results (25 Dec 2026)

Razorpay in these checks is a stand-in in `tests/e2e/backend.ts`, written from Razorpay's published library and documentation. Z8 needs real test keys.

| ID | Check | Result |
|---|---|---|
| Z1 | Lint, type-check, 46 unit tests, 4 database files | ✅ |
| Z2 | Pay in the window, membership starts once; repeated, late and replayed webhooks change nothing | ✅ |
| Z3 | Forged return, forged webhook, wrong amount and a sale from elsewhere activate nothing | ✅ |
| Z4 | Failed then paid; closed window; authorised but not captured; webhook alone is enough | ✅ |
| Z5 | Full refund, at once or confirmed later; a refund that arrives before its payment is taken on the next try | ✅ |
| Z6 | Test keys refused in production, live keys refused elsewhere, no live sale without a webhook secret | ✅ |
| Z7 | Production: public pages listable with canonical, description and share picture; private pages, previews and landing page not; sitemap; structured data equals the page | ✅ |
| Z8 | Real Razorpay test mode: success, failure, closed window, webhook, refund, renewal | ⬜ needs test keys |
| Z9 | Lighthouse on a phone profile, local production build with unconfirmed facts hidden, all public page types: performance 85+, the rest 95+ | ✅ 10 pages: performance 96 to 99, the rest 100 |
| Z10 | Lighthouse on the hosted site | ⬜ at launch |

## Improvements after Phase 5 (29 Dec 2026)

The login service in these checks is a stand-in. E5 needs the owner's Supabase settings.

| ID | Check | Result |
|---|---|---|
| E1 | Buy, log in with an emailed code, log out, Google opens the same account | ✅ |
| E2 | Wrong code refused; stops after ten guesses; unknown emails get no code and the page does not say so | ✅ |
| E3 | Unconfirmed emails, phone codes and passwords cannot claim an account by email; a password reads nothing, even for an admin | ✅ |
| E4 | Phone codes hidden unless switched on; both login steps pass the width and accessibility checks | ✅ |
| E5 | The link in the email logs in, only in the browser that asked | ✅ |
| E6 | Real email on the hosted preview: the link logs in | ✅ by the owner, 30 Dec 2026 |
| E7 | Real email on the hosted preview: the 6-digit code logs in | ⬜ needs the email text saved in Supabase |
| E8 | The strips on About, Gym Training and Online Coaching lead to the coach slider on Home; its branch filter works; program pages show no coaches | ✅ |
| E9 | Programs & pricing: tabs, prices and buying work; old `/plans` links arrive there with the program kept; the quiz leads to the suggested program's prices | ✅ |
| E10 | Online and gym tags show on Home, Programs & pricing, program pages and checkout | ✅ |
| E11 | Page headings stay under 56% (laptop) and 72% (phone) of a 900px screen; measured page length on 8 pages fell 31% on a laptop and 33% on a phone | ✅ |
| E12 | On phones prices swipe, the recommended length comes first, the picked program name stays in view and every price button can be reached | ✅ |
| E13 | The red tapes are never cut, stay clear of the hero numbers, and the hero badge lines up with the page edge | ✅ |
| E14 | The About heading on Home stays on two lines and nothing in its strip is cut, from 360 to 1920 px; the social strip is above the footer | ✅ |
| E15 | Home sections fade in once; after a jump to the bottom, and with reduced motion, nothing stays hidden | ✅ |
| E16 | On phones the chat button hides while scrolling down, returns on the way up, and opens | ✅ |
| E17 | No form or quiz answer is picked in advance; a visit without a branch and an enquiry without gym or online ask for it | ✅ |
| E18 | A member trains from the dashboard: entries survive a reload, finishing saves the weights, undo brings them back, another day can be done today, and the trainer sees the weights but cannot change them | ✅ |
| E19 | Members can save and undo only their own workouts, only this week, with weights from above 0 to 500 kg | ✅ |
| E20 | Share cards draw and save as a picture; the share sheet on a real phone | Drawing ✅, real phone still to check |
| E21 | Trainer writes a plan day by day, copies another client's plan, and starts the next four weeks | ✅ |
| E22 | Trainer starts from a ready-made plan, adds, changes, moves and removes exercises and foods by picking, and keeps, reuses and removes their own ready-made plan. Nobody else can read it | ✅ |
| E23 | Trainer answers check-ins one by one: quick reply, own words, skip keeps what was typed, done without a reply, and a sent reply corrected; the client sees it | ✅ |
| E24 | The trainer's to-do list: a new client asks for a plan, a check-in asks for an answer, and it is empty when both are done | ✅ |
| E25 | Replaces E23 and E24. Dashboard row with work, review with a private note, "Call client" until marked done, next check-in opens by itself, "Change plan" opens the plan, a review corrected; the client sees only that it was reviewed | ✅ |

## Critical cases

Add a result row when each one is built. Full lists sit under each phase in PLAN.md.

| ID | Case | Phase |
|---|---|---|
| C1 | Prices, timings and FAQs change from data alone | 1 |
| C2 | Anonymous users can create a lead but not read any | 1 |
| C3 | Order refused by the server without waiver acceptance | 2 |
| C4 | Waiver text matches §3.1 exactly; box starts unticked | 2 |
| C5 | Acceptance saved with versions and time, and cannot be edited or deleted | 2 |
| C6 | Failed or pending payment never activates a membership | 2, 5 |
| C7 | Repeated success event changes nothing | 2, 5 |
| C8 | Dummy payments unavailable in production | 2, 5, 6 |
| C9 | First login matches only the verified email or phone from checkout | 2 |
| C10 | No role reads or changes another person's rows or files | 3 |
| C11 | Same figure on every dashboard and in chat | 3, 4 |
| C12 | All 12 chat safety questions pass | 4 |
| C13 | Forged webhook rejected | 5 |
| C14 | Private routes and previews not indexed | 1–6 |

## Regression checklist

Run at the end of each phase, for whatever exists by then.

- [ ] Lint, type-check, unit tests, build
- [ ] Production still shows the right site mode
- [ ] Public pages and forms
- [ ] Checkout, waiver, payment outcomes
- [ ] Login and route guards for each role
- [ ] RLS matrix
- [ ] Portal workflows
- [ ] Chat test set
- [ ] Keyboard and axe checks

## Bugs

| ID | Found | Description | Status |
|---|---|---|---|
| 1 | 25 Dec 2026 | v5 headline and map cut off on phones; results card overlapped | Fixed |
| 3 | 25 Dec 2026 | Test payment buttons on a paid order went to "You're in" without saying why | Fixed; the page explains |
| 4 | 25 Dec 2026 | Database test script hid failures of all but the last file | Fixed |
| 2 | 25 Dec 2026 | Database test left a plan switched off, hiding it from browser tests | Fixed; test now undoes itself |
