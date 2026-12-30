# Progress

**Updated:** 30 Dec 2026
**Current:** Six improvements before Phase 6 merged to `main`. First: login by email (the link works on the preview; the code needs the email text changed in Supabase). Also done: one coach slider, one Programs and pricing page, online and gym tags, shorter pages. Phase 5 merged to `main` with real payments off: Razorpay (tested with a stand-in, no real test payment yet) and search setup. Phase 4 merged to `main` and answering with the real AI on the preview for visitors. The 50 launch questions have not run yet.
**Branch:** work on `claude/nifty-brahmagupta-iqhi8a`; merged to `main` on 25 Dec 2026

| Phase | Status |
|---|---|
| Landing page | Live at https://lmfwebsite.vercel.app and checked |
| 1. Foundation and public website | Merged to `main`; tested locally and in CI; full site not yet checked on a hosted preview |
| 2. Authentication, dummy payments, onboarding | Merged to `main`; tested locally and in CI with a stand-in for the login service; not yet tried on a hosted preview |
| 3. Portals | Merged to `main`; tested locally and in CI. On the hosted preview, admin and member Google logins, sign-up approval and trainer assignment work; trainer login, uploads and check-ins not tried yet |
| 4. AI chat | Merged to `main`. Tested locally and in CI with a scripted AI; three visitor questions right with the real one, question set not run |
| 5. Razorpay, SEO, optimisation | Merged, payments off. Waiting for Razorpay test keys and invoice details |
| 6. Testing and launch | Not started |

## Done

- Design, brand and requirements review
- Landing page built, checked locally and pushed
- Plan and tracking files
- Phase 1: public site, database tables with access rules, enquiry forms, landing page switch, tests and CI
- Phase 2: checkout with waiver and discount codes, test payments, Google and phone login, first-login profile, member home and membership pages, guarded trainer and admin entry pages
- Phase 3: member, trainer and admin portals, check-ins with photos, plan files, payment links, refunds, reports with Excel and PDF, nightly lapse job
- Phase 4: chat for visitors, members, trainers and admins, read-only lookups, limits, private log, chat enquiry form, question set
- `LMF` Supabase project has the Phase 1 to 5 tables, the `chat` function, made-up demo people (`scripts/demo-data.sql`), placeholder rows, obvious test prices and test payments switched on. It is for staging only
- Brand assets, tokens, v5 styles and brand guidelines extracted and checked

## Blockers

| Blocker | Who | Holds up |
|---|---|---|
| Google sign-in works on the preview. The live `/auth/callback` address still has to be allowed in Supabase, and the Google app published | Owner | Google sign-in at launch |
| Login email text saved in Supabase (both templates, 6 digits) | Owner | Emails with a code; until then they hold a link, which also logs in |
| Email service (SMTP) and LMF's domain, added in Supabase | Owner, LMF | Emailed codes to anyone outside the Supabase team |
| SMS provider and DLT registration, added in Supabase | Owner, LMF | Phone codes, later. Not needed for launch |
| Google Maps Embed API key | Owner | Embedded maps; directions links work without it |
| Supabase project is in Frankfurt | Owner to decide | Mumbai is closer to visitors; easiest to change before real data exists |
| Groq key in the test environment | Owner | The 50 launch questions |
| Groq plan with enough requests a day, its data settings, and LMF's agreement that client names and figures go to a US company | Owner, LMF | Chat at launch |
| Razorpay test keys and webhook secret, in Vercel (Preview only) | Owner | Real test payments |
| Invoice details: business name, address, tax status | LMF | Invoices |
| WhatsApp number | LMF | WhatsApp links |
| Real photos; origin or licence record for placeholder pictures and icons | LMF, kit designer | Launch |

Launch blockers are in DECISIONS.md.

## Next action

Run `npm run test:chat` (all 12 safety questions must pass), compare the two models. Still owed from Phase 3, skipped by the owner for now: on the hosted preview, log in as a trainer, upload a plan file, send a check-in with a photo and review it.

**Visual source of truth:** docs/BRAND_GUIDELINES.md, `src/styles/` and `public/brand/`.
**Page designs:** the artifact links in LMF-FINAL-PLAN.md §1 hold the v5 pages, CSS and brand kit. They open only for the owner's account. The `/mnt/project-files` path is not available in agent sessions.
