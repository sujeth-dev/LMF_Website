# LMF brand guidelines for the website

The visual source of truth for every phase. Sources: LMF Brand Guidelines v1 (21 Dec 2026), the LMF Brand Kit and its asset packs, and the approved v5 site and admin design.

**If sources disagree:** v5 decides page layout and components. The brand guidelines decide logo, colour, pattern and photo rules. Anything still open is in [Open points](#open-points).

## Where things are

| Path | What it holds | Served to visitors |
|---|---|---|
| `public/brand/` | Web-ready logos, patterns, textures, backgrounds, icons, fonts | Yes |
| `public/images/` | Placeholder equipment pictures | Yes |
| `src/styles/tokens.css` | Colours, gradients, type, spacing, shape, fonts | Once a page imports it |
| `src/styles/v5/` | v5 component styles: `site.css`, `app.css` (login, member, trainer), `admin.css` | Once a page imports it |
| `brand-masters/` | Originals at the highest resolution supplied. Do not edit; export new web versions from here | No |

Load order: `tokens.css`, `v5/site.css`, then `v5/app.css` for portals, then `v5/admin.css` for admin.

## Logo

| Version | Use | Smallest on screen |
|---|---|---|
| Primary (round) | First choice, anywhere it fits | 100 px wide |
| Secondary (wide) | Long, low spaces such as headers | 180 px wide |
| Symbol (lion) | Small spaces, or where the gym name is already close by | 24 px |

- `for-dark` has white letters, for black, graphite and dark steel. `for-light` has black letters, for white, silver and light steel.
- On red, use only the one-colour **black** version. One-colour logos are solid black or white.
- Keep clear space of one eighth of the logo's width on every side.
- Never use both logos in one design.
- Never redraw, recolour, stretch, flip, pattern or distress the logo, or add glow, shadow or outline.
- The logo's own red (`#FF0000`) stays inside the logo. Everything else uses Signal red.
- The app icon is the black lion on Signal red, as shown in the brand kit.

## Colour

| Name | Value | Token | Use |
|---|---|---|---|
| Black | `#0B0B0C` | `--black` | Main background |
| Graphite | `#353839` | `--graphite` | Panels, tracks |
| Steel | `#9AA1A9` | `--steel` | Labels, details |
| White | `#F4F5F6` | `--white` | Text on dark |
| Signal red | `#E2241F` | `--red` | One accent: slash, key line, main action |
| Silver | `#D5D9DD` | `--silver` | Light version only |

v5 adds three dark surfaces (`--ink2`, `--ink3`, `--ink4`) and two softer text greys (`--text-soft`, `--text-body`).

**Contrast, calculated from the values above.** Small text needs 4.5:1; large text (24 px, or 18.7 px bold) needs 3:1.

| Pair | Ratio | Small text |
|---|---|---|
| White on black | 18.0 | Yes |
| White on graphite | 10.8 | Yes |
| Steel on black | 7.5 | Yes |
| Steel on `--ink3` | 6.5 | Yes |
| Steel on graphite | 4.5 | Just |
| White on red | 4.3 | No, large only |
| Black on red | 4.2 | No, large only |
| Red on black | 4.2 | No, 24 px and up only |
| Red on graphite | 2.5 | Never |
| Red on steel | 1.8 | Never |

**Print:** black C60 M40 Y40 K100 for large areas, K100 for small text. Signal red starts at C0 M95 Y95 K5, matched to a printed proof.

## Typography

| Font | Role | Weights |
|---|---|---|
| Unbounded | Headlines, numbers, prices; always capitals | 700, 800 |
| Barlow | Everything else, in sentence case | 400, 500, 600, 700 |
| Archivo | Navigation, tabs and the "open now" pill only (v5) | 500, 600 |

- Body is Barlow 500 at 17 px with 1.55 line height. Heading sizes are `--h1`, `--h2` and `--h3`.
- Headlines: six words or fewer, left-aligned, ending in a full stop, at least twice the size of the support line. At most one red word.
- Fallbacks: Arial Black for headlines, Arial for the rest.
- **Barlow has no rupee sign (₹).** Use `--body-inr` for any body text with a price.
- The web fonts cover Latin text only. Unbounded and Archivo there have no → or ★; use the icons instead.

## Graphic system

- **One angle.** Every slash and cut leans 12° right (`--skew`).
- **One pattern per design, never two.** Full strength only when nothing sits on top; about 10% behind a photo, object or text.
- Type sits on a solid band, not directly on a busy pattern.

| Pattern | Job | Matching graphic |
|---|---|---|
| Plate cut | Main brand background: website, cards, signs | Plate edge |
| Compass | Weights and strength | Dial |
| Dashes | Classes and offers | Dash strip |
| Heartbeat | Cardio | Heartbeat |
| Quiet dashes | Behind text | Slash |

**Brushed steel:** `textures/brushed-steel.webp` over `--steel-grad`, so the gradient shows while the picture loads. In heroes it sits at 16% opacity over `--hero-grad`.

## Components from v5

| Component | Class | Notes |
|---|---|---|
| Button | `.pill`, `.red`, `.dark`, `.sm` | 48 px high (38 px small), fully rounded |
| Chip | `.chip`, `.red` | 30 px high |
| Card | `.card` | 20 px radius, hairline border |
| Eyebrow label | `.eyebrow` | 12 px, wide tracking, capitals |
| Header | `nav .wrap`, `.brand`, `.menu` | 78 px high, 66 px on phones |
| Hero | `.hero`, `.phero` | Spotlight gradient plus steel, no photo |
| Red tape | `.tape`, `.rev` | Tilted −2° or 1.6°, black Unbounded text |
| Steel heading band | `.steel.sband` with `.lift` | Content overlaps its lower edge |
| Plate edge divider | `.pedge`, `.flip` | Inline SVG below |
| Before and after | `.ba` | Needs members' written consent |
| Trainer carousel | `.track`, `.coach` | Horizontal scroll with snap |
| Form fields | `.fld`, `.inp`, `.seg` | 50 px high |
| Portal shell | `body.app`, `.side` | 252 px sidebar |

Focus is a 3 px white outline, 3 px away. Tape and badge movement runs only when the visitor has not asked for reduced motion.

Two v5 shapes must stay inline, because page styles and fonts do not reach an `<img>`:

```html
<!-- Plate edge between two sections; .pf takes the next section's colour -->
<div class="pedge" aria-hidden="true"><svg viewBox="0 0 1200 96" preserveAspectRatio="none"><path class="pf" d="M0 96V62H520Q548 62 556 46L568 22Q576 6 604 6H1200V96Z"/><path d="M0 50H508Q536 50 544 34L556 10Q560 2 572 0" fill="none" stroke="#9AA1A9" stroke-opacity=".45" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="M0 62H520Q548 62 556 46L568 22Q576 6 604 6H1200" fill="none" stroke="#E2241F" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>

<!-- Spinning hero badge -->
<div class="round"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#E2241F"/><g class="spin"><path id="ringlmf" d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1-140 0" fill="none"/><text font-family="Unbounded,Arial Black" font-weight="800" font-size="15.5" fill="#0B0B0C"><textPath href="#ringlmf" textLength="436" lengthAdjust="spacing">LEON MAESTRO DE FITNESS •</textPath></text></g><circle cx="100" cy="100" r="46" fill="#0B0B0C"/></svg><img src="/brand/logos/lmf-symbol-red.svg" alt=""></div>
```

## Icons

68 icons in one family: 24 × 24 grid, 2 px line, round ends. Smallest size 24 px. Use white on dark, black on light and black on red. Red versions are for a single highlight.

`icons/social/` holds the Instagram, YouTube, WhatsApp and Google outlines from v5. They take the text colour, so place them inline.

## Photography

- Real members and coaches, mid-set. One hard light from the side, cool tone, dark plain background with room for words.
- Never stock models, flexing, mirror selfies, smoke, sparks, neon or orange filters.
- Phone editor settings: brightness −20, contrast +25, warmth −15, saturation −60 with red at 0, shadows −30, highlights −20.
- Publish a person's name, photo or result only with their written consent.

## Voice

Direct, calm, earned. Short sentences, real numbers, one clear ask. No exclamation marks, slang, false urgency or promises about results.

## Web standards

- Largest image on a page under 200 KB. Self-hosted fonts only.
- Prefer SVG. Use WebP for textures and photos.
- For a full Plate cut background use `plate-cut-solid.webp` (about 45 KB), not the 165 KB SVG.

## Asset check, 25 Dec 2026

| Group | Best original | Transparent | Result |
|---|---|---|---|
| Logos | SVG, PDF, 3000 px PNG | Yes | Good. The supplied `lmf_logo_1.pdf` is itself pictures (972 px round, 1404 px wide), so the SVG and PDF versions are tracings of it |
| Patterns | SVG tile 1360 × 1280, PNG and JPG 2040 × 1920 | Both kinds | Good |
| Graphics, dividers | SVG, PNG 1600 × 960 and 2720 × 144 | Yes, except tape and dash strip, which are solid | Good |
| Textures | JPG 1200 × 700; one brushed steel at 1920 × 1080 | No | Fine as overlays; soft if stretched full-width on large screens |
| Backgrounds | JPG 1920 × 1080, 1080 × 1920, 1080 × 1350 | No | Good on standard screens; no version for high-density desktops |
| Icons | SVG | Yes | Good |
| Pictures | JPG 1680 × 1120 and 1280 × 1600 | No | Placeholders only |

All 283 web images open and show content. v5's 20 inner pages were rendered with these styles and assets at 1440 and 390 px and compared with the design: no visible difference.

## Permitted use

| Asset | Position |
|---|---|
| LMF logos, patterns, graphics, icons | LMF's brand kit, for LMF's own use. This repository is public; that does not license them to anyone else |
| Unbounded, Barlow, Archivo | SIL Open Font License 1.1: web use and self-hosting allowed. Keep the `OFL-*.txt` files with the fonts |
| Equipment pictures | 3D-render placeholders from the brand kit, not photos of LMF. **No licence record supplied**; replace before launch |
| Icon family | No separate licence record supplied. LMF or the designer to confirm the drawings are original or openly licensed |
| Social icons | The marks belong to their owners; follow each company's brand rules |

## Changes made to supplied files

- Files renamed to lower case with hyphens. Contents unchanged unless listed here.
- `lmf_logo_1-original.pdf`: author, title and date details removed because they named a person. All four pages render the same as the supplied file.
- WebP files, the smaller PNG logos, the favicon and the app icons are exports from the masters.
- Barlow, Unbounded and Archivo web fonts are v5's Latin subsets. The full Archivo font came from the Google Fonts repository, because the kit does not include it.
- `kettlebells-v5-crop.webp` is v5's own file, unchanged. The wider original came out of the brand kit PDF.

## Left out on purpose

| Item | Why |
|---|---|
| v5 page HTML and page mock-ups | They name real people with results and reviews; consent is pending and the repo is public (DECISIONS D9) |
| Templates and brand boards with text | Layout examples carrying unconfirmed prices, dates and branch claims |
| Festival pictures | Social media use, not part of the website |
| Icon PNGs (512 px) | Exports of the SVGs, which are sharper at any size |
| v5's branch map drawing | Shows two branches, still unconfirmed; to be rebuilt from real branch data |

All of these remain in the ArcLabs Drive folder and the design artifacts.

## Missing, and who can supply it

| Missing | From |
|---|---|
| Designer's original vector logo (AI, EPS or SVG); needed for large signs, not for the site | LMF or the logo's designer |
| Real photos of the gym, coaches and members, with written consent | LMF |
| Licence or origin record for the equipment pictures and icons | Whoever made the kit |
| Original 3D files or larger renders of the equipment pictures | Whoever made the kit |
| Social sharing image (1200 × 630) | Made in Phase 5 from approved assets |

Drive and the design artifacts open only for the ArcLabs account.

## Open points

- **Logo red** `#FF0000` and Signal red `#E2241F` differ. The kit keeps both; LMF has not confirmed.
- **Red buttons:** v5 puts 15 px white text on red, at 4.3:1. That misses the 4.5:1 target for small text, and black on red does too. Options are larger bold button text (19 px) or a slightly darker red for buttons. Decide in Phase 1.
- **Small red labels:** v5 sets the 11 px branch tag in red, against the 24 px rule. Use steel or white instead.
- **Archivo** is in v5 but not in the brand guidelines. Kept because v5 is approved.
