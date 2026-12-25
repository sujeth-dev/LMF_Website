# Build log

Newest first.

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
| 25 Dec 2026 | `6533db9` | Vercel, from `main` | Not recorded yet | Vercel reports success; page not opened |
| 25 Dec 2026 | `26d0e7b` | Vercel, from `main` | Not recorded yet | Vercel reports success; page not opened |
| 25 Dec 2026 | `892ee0d` | – | – | Not deployed: GitHub shows no Vercel project linked |
