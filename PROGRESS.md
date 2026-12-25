# Progress

**Updated:** 25 Dec 2026
**Current:** Phase 1 built and tested locally. Hosted checks remain (see Blockers).
**Branch:** work on `claude/nifty-brahmagupta-iqhi8a`; merged to `main` on 25 Dec 2026

| Phase | Status |
|---|---|
| Landing page | Merged to `main`; Vercel reports the deployment succeeded; live URL not yet opened and checked |
| 1. Foundation and public website | Merged to `main`; tested locally and in CI; hosted site not yet opened and checked |
| 2. Authentication, dummy payments, onboarding | Not started |
| 3. Portals | Not started |
| 4. AI chat | Not started |
| 5. Razorpay, SEO, optimisation | Not started |
| 6. Testing and launch | Not started |

## Done

- Design, brand and requirements review
- Landing page built, checked locally and pushed
- Plan and tracking files
- Phase 1: public site, database tables with access rules, enquiry forms, landing page switch, tests and CI
- `LMF` Supabase project set up with the Phase 1 tables and placeholder rows
- Brand assets, tokens, v5 styles and brand guidelines extracted and checked

## Blockers

| Blocker | Who | Holds up |
|---|---|---|
| Live URL (https://lmfwebsite.vercel.app) not opened and checked | Owner | Closing the landing page milestone |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `LEAD_HASH_SECRET` in Vercel | Owner | Hosted previews use built-in placeholder content and cannot save enquiries until then |
| Google Maps Embed API key | Owner | Embedded maps; directions links work without it |
| Supabase project is in Frankfurt | Owner to decide | Mumbai is closer to visitors; easiest to change before real data exists |
| Build environment cannot reach Supabase, Vercel or Razorpay hosts | Owner, environment network settings | Checking hosted services from agent sessions |
| WhatsApp number | LMF | WhatsApp links |
| Real photos; origin or licence record for placeholder pictures and icons | LMF, kit designer | Launch |

Launch blockers are in DECISIONS.md.

## Next action

Add the Supabase values to Vercel and check the hosted preview. Then Phase 2, first task: accounts, roles and checkout tables.

**Visual source of truth:** docs/BRAND_GUIDELINES.md, `src/styles/` and `public/brand/`.
**Page designs:** the artifact links in LMF-FINAL-PLAN.md §1 hold the v5 pages, CSS and brand kit. They open only for the owner's account. The `/mnt/project-files` path is not available in agent sessions.
