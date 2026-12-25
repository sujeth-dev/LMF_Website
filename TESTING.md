# Testing

Status: ✅ passed · ❌ failed · ⬜ not run. Record only checks that were actually run, with date and commit.

## Results

### Landing page

| ID | Check | Result | When |
|---|---|---|---|
| L1 | Renders at 360, 768, 844 (landscape) and 1440 px with no sideways scroll | ✅ Chromium | 25 Dec 2026 |
| L2 | No failed requests or console errors | ✅ Chromium, local server | 25 Dec 2026 |
| L3 | Official logo, brand fonts and colours display | ✅ by eye, 360 and 1440 px | 25 Dec 2026 |
| L4 | Live Vercel URL loads over HTTPS | ⬜ deployed; URL not yet opened | |
| L5 | Planning files are not served on the live URL | ⬜ URL needed | |
| L6 | Safari, Firefox and a real phone | ⬜ | |

### Brand assets

| ID | Check | Result | When |
|---|---|---|---|
| B1 | All 283 web images open and are not blank | ✅ Chromium | 25 Dec 2026 |
| B2 | v5's 20 inner pages with the extracted styles match the design at 1440 and 390 px | ✅ no pixel differs by more than 10 of 255 | 25 Dec 2026 |
| B3 | Landing page after the move: L1 and L2 repeated at 360, 768, 844 and 1440 px | ✅ Chromium | 25 Dec 2026 |
| B4 | Vercel's build output holds only `index.html`, `brand/` and `images/` | ✅ `vercel build`, run locally | 25 Dec 2026 |
| B5 | Same on the live URL | ⬜ URL needed | |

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
| – | – | None logged | – |
