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
| 2 | 25 Dec 2026 | Database test left a plan switched off, hiding it from browser tests | Fixed; test now undoes itself |
