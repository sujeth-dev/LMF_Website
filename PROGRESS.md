# Progress

**Updated:** 25 Dec 2026
**Current:** preliminary milestone. Phase 1 not started; waiting for the go-ahead.
**Branch:** work on `claude/nifty-brahmagupta-iqhi8a`; merged to `main` on 25 Dec 2026

| Phase | Status |
|---|---|
| Landing page | Merged to `main`; Vercel reports the deployment succeeded; live URL not yet opened and checked |
| 1. Foundation and public website | Not started |
| 2. Authentication, dummy payments, onboarding | Not started |
| 3. Portals | Not started |
| 4. AI chat | Not started |
| 5. Razorpay, SEO, optimisation | Not started |
| 6. Testing and launch | Not started |

## Done

- Design, brand and requirements review
- Landing page built, checked locally and pushed
- Plan and tracking files
- Brand assets, tokens, v5 styles and brand guidelines extracted and checked

## Blockers

| Blocker | Who | Holds up |
|---|---|---|
| Live URL not recorded or checked | Owner to share the URL | Closing the landing page milestone |
| Go-ahead for Phase 1 | Owner | Everything after this |
| Supabase staging project and keys | Owner | Live data in Phase 1; schema work can start on local Postgres |
| Build environment cannot reach Supabase, Vercel or Razorpay hosts | Owner, environment network settings | Checking hosted services from agent sessions |
| WhatsApp number | LMF | WhatsApp links |
| Real photos; origin or licence record for placeholder pictures and icons | LMF, kit designer | Launch |

Launch blockers are in DECISIONS.md.

## Next action

After the go-ahead, Phase 1, first task: set up the Next.js project with tooling and CI, then move the landing page in behind `SITE_MODE`.

**Visual source of truth:** docs/BRAND_GUIDELINES.md, `src/styles/` and `public/brand/`.
**Page designs:** the artifact links in LMF-FINAL-PLAN.md §1 hold the v5 pages, CSS and brand kit. They open only for the owner's account. The `/mnt/project-files` path is not available in agent sessions.
