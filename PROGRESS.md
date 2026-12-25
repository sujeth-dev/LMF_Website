# Progress

**Updated:** 25 Dec 2026
**Current:** Phase 2 built and tested locally on the work branch. Real Google and text message sign-in not tested yet (see Blockers).
**Branch:** work on `claude/nifty-brahmagupta-iqhi8a`; merged to `main` on 25 Dec 2026

| Phase | Status |
|---|---|
| Landing page | Live at https://lmfwebsite.vercel.app and checked |
| 1. Foundation and public website | Merged to `main`; tested locally and in CI; full site not yet checked on a hosted preview |
| 2. Authentication, dummy payments, onboarding | Built; tested locally with a stand-in for the login service; not merged |
| 3. Portals | Not started |
| 4. AI chat | Not started |
| 5. Razorpay, SEO, optimisation | Not started |
| 6. Testing and launch | Not started |

## Done

- Design, brand and requirements review
- Landing page built, checked locally and pushed
- Plan and tracking files
- Phase 1: public site, database tables with access rules, enquiry forms, landing page switch, tests and CI
- Phase 2: checkout with waiver and discount codes, test payments, Google and phone login, first-login profile, member home and membership pages, guarded trainer and admin entry pages
- `LMF` Supabase project has the Phase 1 and 2 tables, placeholder rows, obvious test prices and test payments switched on. It is for staging only
- Brand assets, tokens, v5 styles and brand guidelines extracted and checked

## Blockers

| Blocker | Who | Holds up |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `LEAD_HASH_SECRET` in Vercel, for Preview only | Owner | Enquiries, checkout and login on hosted previews |
| Google OAuth client, added in Supabase, with the preview and live `/auth/callback` addresses allowed | Owner | Google sign-in |
| SMS provider and DLT registration, added in Supabase | Owner, LMF | Phone codes to real numbers; Supabase test numbers work before that |
| Google Maps Embed API key | Owner | Embedded maps; directions links work without it |
| Supabase project is in Frankfurt | Owner to decide | Mumbai is closer to visitors; easiest to change before real data exists |
| WhatsApp number | LMF | WhatsApp links |
| Real photos; origin or licence record for placeholder pictures and icons | LMF, kit designer | Launch |

Launch blockers are in DECISIONS.md.

## Next action

Approve the merge of Phase 2, add the settings above and check the hosted preview. Then Phase 3, first task: plans, exercises and storage tables with access rules.

**Visual source of truth:** docs/BRAND_GUIDELINES.md, `src/styles/` and `public/brand/`.
**Page designs:** the artifact links in LMF-FINAL-PLAN.md §1 hold the v5 pages, CSS and brand kit. They open only for the owner's account. The `/mnt/project-files` path is not available in agent sessions.
