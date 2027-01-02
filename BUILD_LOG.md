# Build log

Newest first.

## 2 Jan 2027: a plain trainer dashboard, check-ins without chat

- Dashboard: one table with client, plan and work to do. Everything else is on the client's page.
- Check-ins: a list, then one page per check-in with three results (On track, Change plan, Call client) and a private note. Replies, quick replies and message bubbles are gone, also from the member portal.
- Plain headings in the trainer portal. The online coaching picture no longer shows a coach texting back.

## 31 Dec 2026: the trainer's day

- The trainer's first page is a list of what to do now: answer check-ins, write plans, ask for a missed check-in, talk about renewing. Each line says who, why, and has one button to the right place.
- The four figures that stood there are on Attendance and My clients.

## 31 Dec 2026: answering check-ins

- One check-in at a time, oldest first, with the weight change, workouts done, the client's words, the last reply and the photo beside the one before.
- Quick replies fill the box and can be changed. One button sends the reply, or marks it done with no reply, and opens the next.
- Replies can be corrected under "Answered".

## 31 Dec 2026: trainers pick instead of typing

- Five workout and six diet plans to start from, marked as samples until an LMF trainer approves them.
- Exercises by body part and foods by group, with search. Sets, reps and amounts are filled in and can be changed.
- "Save as ready-made" keeps a plan for the trainer's next client. Migration `plan_templates`.

## 30 Dec 2026: writing plans is shorter

- A plan is a list of seven days or meals. Only the chosen one opens. Workout and Diet are separate views, with one save bar that stays in sight.
- A plan can start from another client's. Notes are not copied, because they are often about one person.
- "Start the next 4 weeks" is a button, not a tick box. Goal and injuries show above the plan.
- The Plans list says what each client needs, and opens it.

## 30 Dec 2026: member portal people train from

- The week is a row of dates; a ring fills as exercises are ticked. The chosen day opens as a workout: tick, enter the weight, finish. Last time's weight sits beside each exercise.
- A workout can be done on any day of its week, so a missed one can be caught up.
- Workout plans run four weeks. The trainer sees which clients need a new one.
- My plan has a Workout and a Diet view. Diets are written meal by meal.
- Progress says one thing first, the weight change, then lets the member step through past check-ins.
- Share cards: week, best lift, plan and progress, as a story or a post.

## 30 Dec 2026: Home polish

- Uncut tapes, even gaps, soft fades, cleaner photos, hover states, tidier hero.
- Social strip back above the footer; About section tidied.
- The rest of the design review: Two ways, coaches, results, branches, a closing step, fade-ups, chat button on phones.
- Plainer wording, forms with nothing picked in advance, and the faults from the whole-site review.

## 30 Dec 2026: improvements merged to `main`

- Email login, coach slider, one pricing page, online and gym tags, shorter pages, softer section changes. The public site still shows the landing page only.

## 30 Dec 2026: fewer repeats

- Programs and Pricing are one page, `/programs`; `/plans` redirects.
- The coach slider is on Home only; other pages have a short strip.
- Online and gym programs have their own tag, icon and picture.
- Shorter pages: compact headings with facts beside them, tighter gaps, one footer with the social links, cards that swipe on phones.
- About flows as one picture; the other pages except Home fade softly between sections.

## 29 Dec 2026: login by emailed code

- Email code login, its email design (`supabase/templates/login-code.html`) and migration `email_codes`.
- Phone codes hidden until `PHONE_LOGIN=on`. Checkout, login and help texts say so.

## 26 Dec 2026: Phase 5 merged

- Merged at the owner's request before a real Razorpay test payment; that test is still owed (TESTING Z8).
- Smaller home headline, so the numbers show before the first scroll.

## 25 Dec 2026: Phase 5, Razorpay and search

- "Log in" button in the header on every screen, "Trainer and staff login" in the footer, and a login page that says who it is for.
- Fixed: a waiver tick made while a discount code was being checked was lost.
- Razorpay behind the existing checkout: orders, payment window, signed return, webhooks and full refunds. Off until keys are added; previews keep the pretend payments.
- Migration `razorpay` applied to the `LMF` staging project.
- Titles, canonical links, share picture, sitemap, structured data and caching. Nothing is listed by search engines until launch.

## 25 Dec 2026: Phase 4 merged to `main`

- Merged with the owner's approval. The 50 launch questions, 12 of them on safety, have not run with the real AI yet and must pass before the full site opens.

## 25 Dec 2026: Phase 4, AI chat

- "Ask SIMBA" on the website and in all three portals. Answers come from the site's own prices, timings and FAQs, or from read-only lookups with the person's own access.
- Supabase function `chat`, migration `chat` (log, limits, lookups, nightly delete after 90 days) and seven FAQ answers, on the `LMF` staging project.
- Enquiry form inside the chat, saved with source `chat`.
- Launch question set written. Not run: no AI key yet.

## 25 Dec 2026: Phase 3 merged to `main`

- Merged with the owner's approval. Trainer login and file uploads on the hosted preview are still to be tried.

## 25 Dec 2026: Phase 3, portals

- Member: dashboard, plan, weekly check-in with photo and chart, membership with receipts and requests, profile editing.
- Trainer: dashboard, own clients, workout and diet plans with files, check-in review, attendance.
- Admin: overview, leads board, clients, trainers, plans and codes, payments, pending requests, reports with Excel and PDF.
- Migration `portals`: tables, access rules for each role, private file storage, shared figures, admin functions, nightly lapse job. Applied to the `LMF` staging project, with made-up demo people.
- Payment links open LMF's order summary. A paid test order now says why its buttons do nothing.
- Added `write-excel-file` and `pdf-lib`.

## 25 Dec 2026: buy buttons on program pages

- Each online program page now shows its plans with Buy buttons, as the online coaching and plans pages do ("Join for" became "Buy").
- Previews say why buying is off, naming any missing Vercel setting. Production never shows this.

## 25 Dec 2026: Phase 2, checkout, test payments and accounts

- Checkout for online plans: details, order summary, discount code, waiver, payment, result. Buttons lead there only when payment, prices and terms are in place; otherwise they still lead to a coach.
- Payments: one interface and one event handler. The test provider signs its events like a real one and is refused in production.
- Login with Google or a phone code, first-login profile, member home, membership and payment history, log out. Trainer and admin have a guarded entry page only.
- Two migrations, applied to the `LMF` Supabase project, with test payments switched on there.
- Found and fixed while testing: the server key had no table access on the hosted project, which would have broken checkout; private pages could be pre-built when settings were missing; tick boxes shrank, a label was cut off and log out was missing on phones.

## 25 Dec 2026: Phase 1, public website

- Next.js app with fifteen public pages, shared components from v5, and the landing page behind `SITE_MODE`. Visible changes from v5 are D18 to D22 in DECISIONS.md.
- Database: eight tables with access rules, and one function that saves enquiries. Applied to the `LMF` Supabase project with placeholder rows.
- Three forms: visit, enquiry, coach call.
- Tests: unit, database access, browser (preview and production builds), and a GitHub Actions workflow.
- Found and fixed while testing: clipped phone headlines and map from v5; low contrast in the phone tape.

## 25 Dec 2026: brand assets

- Added original brand files (`brand-masters/`), web versions (`public/brand/`, `public/images/`), `src/styles/tokens.css`, v5 component styles and `docs/BRAND_GUIDELINES.md`.
- Moved the landing page to `public/index.html` and pointed it at the shared assets; removed the duplicate `assets/` folder.
- Added `vercel.json` so only `public/` is served.

## 25 Dec 2026: merged to `main`

- Landing page and planning documents merged with the owner's approval.

## 25 Dec 2026: planning documents

- Added the six-phase plan and tracking files; stored the requirements unchanged.
- Reviewed the v5 site and admin designs, brand guidelines and the older deployment guide. Conflicts are recorded in DECISIONS.md.

## 25 Dec 2026: landing page (`892ee0d`)

- Added a standalone `index.html` with the official logo, v5 hero style, brand fonts and a call button. No build step or backend.
- Added `.vercelignore` so planning files are not served, and `.gitignore` covering environment files.
- Pushed to `claude/nifty-brahmagupta-iqhi8a`.

## Deployments

| Date | Commit | Environment | URL | Result |
|---|---|---|---|---|
| 25 Dec 2026 | `a4bad3c` | Vercel, from `main` | https://lmfwebsite.vercel.app | Opened and checked: landing page only, not indexed; checkout, login, member, admin and payment addresses redirect to it |
| 25 Dec 2026 | `a4bad3c` | Vercel, branch preview, redeployed with the Supabase values | Not recorded yet | Build read the `LMF` database; page not opened |
| 25 Dec 2026 | `7d3767c` | Vercel, from `main` | https://lmfwebsite.vercel.app | Opened and checked: landing page only, not indexed |
| 25 Dec 2026 | `ad18537` | Vercel, branch preview | Not recorded yet | Vercel and GitHub Actions report success; page not opened |
| 25 Dec 2026 | `6533db9` | Vercel, from `main` | Not recorded yet | Vercel reports success; page not opened |
| 25 Dec 2026 | `26d0e7b` | Vercel, from `main` | Not recorded yet | Vercel reports success; page not opened |
| 25 Dec 2026 | `892ee0d` | – | – | Not deployed: GitHub shows no Vercel project linked |
