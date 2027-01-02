# Decisions, assumptions and approvals

Order of authority: the project owner's instructions → LMF-FINAL-PLAN.md ("the spec") → v5 design → brand guidelines → the older "develop, test and deploy" guide.

## Decided

| ID | Decision | Why |
|---|---|---|
| D1 | Six phases: dummy payments in Phase 2, Razorpay in Phase 5 | Owner's instruction; replaces the spec's step 2 ordering |
| D2 | Portals cover online clients only | Spec §1. The v5 member and trainer screens show gym members, branches and session logs; keep their look, drop that content |
| D3 | Login is Google or phone code | Spec §3. The v5 login screen shows email or mobile code, so it needs a Google button and no email code |
| D4 | Role and table names follow the spec (`client`, `leads`, `users`) | The older guide uses `member`, `enquiries`, `profiles` |
| D5 | Chat runs in a Supabase Edge Function; the AI never writes leads | Spec §8. The older guide has a server route and lets the AI save enquiries |
| D6 | Renewals are one-time payments the client starts; no auto-renewal | The spec describes a Renew button only; the older guide's subscriptions are not carried over |
| D7 | `SITE_MODE` keeps the landing page on production until launch, while previews show the full app | Always deployable, never half-built in public |
| D8 | Landing page is `noindex` and shows only name, city, services and the phone number from the brand guidelines | Founding year, branches, timings and prices are unconfirmed |
| D9 | v5 page source is not committed as is | The repo is public and the mock-ups name real people with results and reviews, while consent is still pending. Brand assets are fine |
| D10 | Commits use the repository owner's identity, with no AI attribution | README rule |
| D11 | Original brand files live in `brand-masters/`, outside `public/` | Keeps masters separate from web versions and off the website |
| D12 | Only `public/` is served; the landing page moved there | Vercel treats `public/` as the site root, and asset paths stay the same in Next.js |
| D13 | Production shows the full site only with `SITE_MODE=full`; every page and form is closed until then | A missing or mistyped setting must fail safe |
| D14 | Every content row has an `is_placeholder` mark. Previews show marked rows, production never does | Confirming a fact is one database edit, and nothing unconfirmed can slip out |
| D15 | Added a `site_facts` table for phone, rating, years, offer and social links | These need to change without code edits and fit no other table |
| D16 | Visitors create leads only through one database function; they have no access to the `leads` table | Duplicate, consent and rate checks cannot be skipped by calling the database directly |
| D17 | Limit: 10 enquiries an hour per address, 3 per phone number. Addresses are stored only as one-way codes for a day | Enough for families and shared networks; no raw addresses kept |
| D18 | The contact permission box is not pre-ticked, unlike v5 | Consent should be an action |
| D19 | Text on Signal red is pure white, 4.6:1; the branch tag is steel | Passes the 4.5:1 target without changing the red |
| D20 | On phones, v5's hero headlines are smaller and the drawn map is hidden | v5 cut the headline off and cropped both pins out |
| D21 | Database edits reach the site within about a minute | Pages stay fast and keep the last good copy if the database is down |
| D22 | Online plan buttons lead to "Talk to a coach first" until checkout exists; member login link left out | No dead ends |
| D23 | Orders, payments and memberships change only through database functions that the server key alone can call | One place for price, waiver and activation rules, whatever calls it |
| D24 | Test payments need both a non-production site and a database switch (`allow_test_payments`), off by default | Two independent blocks |
| D25 | Login offers Google and a phone code; v5's email code is left out | The spec (§3) names Google and phone |
| D26 | A login opens a plan only through the email or phone it has proved. Once one login is linked, the other is not linked by itself; the page explains and gives the phone number | Details typed at checkout are not proof of identity |
| D27 | The code page says the same thing whether or not a number has an account, and only sends codes to numbers that do | Does not reveal members; limits SMS cost |
| D28 | The browser never talks to Supabase; session cookies cannot be read by scripts | Smaller attack surface |
| D29 | A plan bought while another runs starts the day after it ends; the last day is included; dates follow India | §3 |
| D30 | On phones, the portal shows a log out link, which v5 hides; text on the red renew card is white | No way out otherwise; contrast |
| D31 | Check-ins run Monday to Sunday in India and are due by Sunday. Only full weeks inside a running, unpaused plan count | One rule for every rate, reminder and "missed" flag |
| D32 | The check-in reminder shows in the portal, on the member home page | No message service is set up; automatic WhatsApp is "later" in the spec |
| D33 | Members and admins download a payment receipt, not a tax invoice. Test payments say so on it | Legal name and tax details are not confirmed |
| D34 | Admins cannot open progress photos; only the client and their trainer can | Least access; no admin page needs them |
| D35 | A trainer keeps seeing a client for 14 days after the plan ends, unless it was ended early or moved | Same window in which a client can still renew before counting as lapsed |
| D36 | Payment links open LMF's own order summary, last 14 days and belong to one client. Contact details are not filled in from the link | The waiver always applies; a forwarded link shows nobody's details |
| D37 | Trainers added in the portal do not appear on the public website by themselves | LMF confirms names and bios first |
| D38 | All dashboards and reports read the same database view and functions | A figure cannot differ between pages |
| D39 | PDF files use a font without Indian scripts or the rupee sign: amounts read INR, other letters show as "?". Excel keeps everything | Avoids shipping a large font; change if LMF needs it |
| D40 | The chat uses Groq with `openai/gpt-oss-120b`; `GROQ_MODEL` changes it | Owner's choice of provider, instead of the spec's Gemini Flash or Claude Haiku. The question set decides between this and `openai/gpt-oss-20b` |
| D41 | The website's server sends the public facts to the chat function with each question, read with the same code as the pages | Prices, timings and hidden unconfirmed facts can never differ between the site and the chat; no copy to refresh |
| D42 | Only the website's server can call the chat function. Who is asking is read from the database with the person's own login | A caller cannot claim to be someone else or feed the assistant other prices |
| D43 | A reply is checked sentence by sentence before it is shown: a price that is not in the facts stops it and hands over to a person | "If unsure, it doesn't guess", enforced and not only asked for |
| D44 | A health question never reaches the AI, and its words are not kept in the log | Spec's privacy rule, applied to what people type as well |
| D45 | Phones, emails, notes, injuries, goals and photos are left out of what the AI can look up. Client names are sent when a trainer or admin asks about clients | Least data; the answers need names |
| D46 | No chat on checkout pages | Nothing may cover the waiver or the pay button |
| D47 | The assistant is called SIMBA, always shown as LMF's AI assistant | Owner's choice of name; people must still know they are talking to an AI |
| D48 | Razorpay's test mode is its own provider, `razorpay_test`, under the same switch as pretend payments | Test records can never pass for real ones, and unconfirmed prices or terms can never be sold for real money |
| D49 | Live keys work in production only, test keys elsewhere only | A mix-up closes payment instead of taking money by mistake |
| D50 | After the payment window, the signature is checked and Razorpay is asked for the payment's state; webhooks settle everything else | The buyer gets in at once, and a lost or late message changes nothing |
| D51 | Webhook events are named by payment and type, not by Razorpay's unsigned event id | Repeats and replays cannot act twice |
| D52 | Events for payments made outside the website are answered with "received" | Razorpay switches a webhook off when it keeps being refused |
| D53 | Only a full refund marks a payment as refunded; a partial one made in Razorpay's dashboard is logged | The site offers full refunds only |
| D54 | Public pages may be listed only when production runs with `SITE_MODE=full`; `SITE_URL` sets the address in links and the sitemap | Launch is one switch |
| D55 | One "Log in" button in the header for members, trainers and staff | Owner's request; v5 had none. The account decides which portal opens, so nobody can pick the wrong door |
| D56 | The home headline is smaller than v5 and also sized by screen height; on phones the chat button is an icon | Owner's request: the numbers must show before the first scroll |
| D57 | Login by a 6-digit emailed code next to Google, through Supabase. The same email opens the same account either way | Owner's request, for people without a Google account |
| D58 | Text message codes stay built but hidden until `PHONE_LOGIN=on` | They need an SMS company and LMF's DLT approval; a box that sends nothing misleads people |
| D59 | A password login opens nothing, enforced in the database; ten guesses an hour per email or number | Somebody could register a password on another person's email before that person's first login |
| D60 | The link in Supabase's standard email logs in too | Email login then works before anyone edits the email texts |
| D61 | The coach slider sits on Home only; About, Gym Training and Online Coaching have a short "Meet your coaches" strip that leads there; program pages show no coaches | The same coaches on many pages felt repetitive (owner, 30 Dec 2026) |
| D62 | One page, `/programs`, holds every program, membership and price; `/plans` redirects to it. Online Coaching and Gym Training link there instead of repeating prices; each program page keeps its own | Two menu items led to overlapping content (owner approved, 30 Dec 2026) |
| D63 | Online is a white tag with a phone, gym a red tag with a barbell, on Home, Programs & pricing, program pages and checkout; the two Home cards carry pictures | The difference was too subtle (owner chose from four ideas, 30 Dec 2026) |
| D64 | Page headings are about half their old height, with facts, the two ways, the video or the dial beside them; tighter gaps; socials sit inside one compact footer; on phones prices, program cards and results swipe, recommended first | Owner asked for about 25% less scrolling and chose "heading plus facts" (30 Dec 2026). The v5 heading size, gaps and separate socials band are replaced in `site-additions.css` |
| D65 | Pages flow instead of stacking boxes. About: the photo fades in under the heading and out into the next section, with the mission on it; the parts below are split by thin lines. Other pages follow lightly: a faint kettlebell photo on Gym training, soft fades between sections, no box around the coach and closing parts. Price, branch and form cards stay. Home is unchanged | Owner found the step from heading to photo too rough (30 Dec 2026). Departs from the brand rule "heading area without a photo" at the owner's request |
| D66 | Home polish: red tapes run off the screen uncut, one 24–32px gap between every section heading and its cards, steel and grey sections fade on Home too, the red wash on photos is a third as strong, buttons and pressable cards answer the pointer. Hero: badge inside the page edge, "branches in Bengaluru", hours as "5 AM–10 PM" | Owner approved these from the design review and kept the amount of red as it was (30 Dec 2026) |
| D67 | The "Follow the floor" strip with its red plate edges is back above the footer on every page. Home, About: heading on two lines, smaller mission text, "Two branches, one standard" in place of the third "12+ years" | Owner missed the strip that D64 folded into the footer (30 Dec 2026) |
| D68 | Rest of the Home review: soft light behind the online phone, the offer as an outline tag with a red dot, coach photos edge to edge with the role named once, a level results arrow, a shorter map, a closing "Start with one visit." step, sections that fade up once, closer shadows, slower tapes, and a chat button that steps aside on phones | Owner asked for everything left in the review, extras included (30 Dec 2026). The red borders and icon stay, as chosen in D66 |
| D69 | Plainer wording across the site: slogans that said nothing became facts or simple labels. Forge your strength, More than a gym, Two ways to train, Train with the best trainers, Verified results, Two branches and the mission stay. Forms and the quiz start with nothing picked; a visit needs a branch and an enquiry needs gym or online. Check-ins are weekly everywhere | Owner found the wording machine-written, and kept the coach and results headings (30 Dec 2026). LMF still confirms the claims |
| D70 | Workout plans run in four-week blocks: the trainer writes one week and it repeats. With 30 clients that is about 30 plans a month, against about 130 if every client got a new one weekly. Small changes can be made any day without starting a new block; weekly check-ins stay |
| D71 | A finished workout is saved once, with the weights used (`workout_logs`). Exercise names and the title come from the plan on the server. Ticks before that, and meal ticks, stay on the member's device |
| D72 | Exercises and meals are stored inside the existing plan text, so older plans still open. They show as day names or notes until the trainer adds the lists |
| D73 | Share cards are drawn in the browser and nothing is uploaded. Body weight is off unless the member turns it on. No web address on the cards until LMF has its domain |
| D74 | A plan can start from a ready-made plan, the trainer's own, another client's, or blank. Exercises and foods are picked from a list; sets, reps and amounts are changed in place. A trainer's own ready-made plans are private to them, and notes are never copied |
| D75 | The ready-made plans and lists in `src/lib/plan-library.ts` are samples written for testing. **Launch blocker:** an LMF trainer approves or replaces each one, diets above all, before members use them |
| D76 | "Reviewed" became "answered": a check-in is finished by sending a reply or by marking it done without one. Quick replies are plain sentences the trainer sees and can change before sending; nothing is sent on its own |
| D77 | The trainer's dashboard became "Today", a to-do list. A plan is due when a client has none or its four weeks are over. Renewals show from 7 days before the end to 7 days after. WhatsApp does not report back, so a message is ticked off when its button is pressed, on that device only, with an undo |
| D78 | Replaces D76 and D77. LMF has not promised chat, so trainers do not write to clients in the portal: the client sees only "Reviewed by your trainer" and the updated plan. The result and the private note are for the trainer and LMF. Calls and messages are marked done by hand and saved for that trainer on every device |

## Assumptions to confirm

Used as defaults so work can continue.

| ID | Question | Default used | Affects |
|---|---|---|---|
| A1 | Sign off the spec's **[Proposed]** items: waiver records and versions, server check, re-consent on renewals, separate health consent, extra tables, chat limits, chat privacy and log deletion, shared definitions | Build as proposed | Phases 1–4 |
| A2 | Does a paid sign-up wait for admin approval? §3 gives access after payment; §7 lists sign-ups to approve | Access is immediate; approval covers the check and trainer assignment | Phases 2–3 |
| A3 | v5 has five online programs with three lengths each; the spec's `plans` table has no program | Add a program field, so one program and length is one plan. Built | Phase 1 |
| A4 | v5 shows gym prices and a "book a visit" form; the spec's plans are online only | Gym prices use the same source, marked `gym` and not purchasable; visits are saved as leads with their interest and branch | Phase 1 |
| A5 | Plans, about, locations, contact, checkout, onboarding, progress, trainer plans, check-ins, analytics and chat have no v5 page | Compose from v5 components, review on preview | Phases 1–4 |
| A6 | Checkout must exist before a membership does | Add a checkout order record; `payments` links to the membership after success | Phase 2 |
| A7 | Reports need ratings and cancellations, but no table holds them | Add a cancelled state; leave ratings out until LMF says how they are collected | Phase 3 |
| A8 | Razorpay activation usually needs privacy and refund pages; the spec lists only the disclaimer and terms | Plan the page slots; LMF supplies the text | Phases 1, 6 |
| A9 | What does "upgrade" mean for price and time already paid? | A different plan at full price that starts after the current one; no credit is given or promised | Phase 2 |
| A10 | Online prices are missing, so checkout could not be tried | Obvious test prices (₹1,111, ₹3,333, ₹6,666), labelled, never shown in production | Phase 2 |
| A11 | Wording of the health-data consent | Plain sentence written for the build; needs LMF's legal review with the waiver | Phase 2, **Launch** |
| A12 | A refund marks the payment only | The admin decides about the membership, until LMF sets a refund rule | Phases 2–3 |
| A13 | What does rejecting a sign-up do? They have already paid | It only closes the check. The admin ends the plan or refunds it separately | Phase 3 |
| A14 | Buying a plan with a deactivated account | The purchase opens the account again | Phase 3 |
| A15 | What counts as a renewal, for reports | Any plan bought after an earlier one, including a different program | Phase 3 |
| A16 | The spec's visitor questions had few approved answers | Seven answers written from how the website works, marked unconfirmed, so production hides them until LMF approves them | Phase 4, **Launch** |
| A17 | Questions LMF has not answered (UPI, training every day, food before a workout) | The chat hands over to LMF. Add rows to `faqs` to answer them | Phase 4 |
| A18 | Visitor limit per network | 40 messages an hour, on top of 20 a chat | Phase 4 |

## Open decisions from the spec (§12)

| # | Decision | Default until answered | Needed by |
|---|---|---|---|
| 1 | Real online plan prices | Marked placeholders | **Launch** |
| 2 | Founding year, one or two branches, logo red rule | Not shown as fact; logo red stays inside the logo | **Launch** |
| 3 | Pause and refund rules | Requests go to admin; no policy shown | **Launch**, ideally Phase 3 |
| 4 | Trainers see their own performance numbers? | Own totals only | Phase 3 |
| 5 | Lapse window | 14 days | Phase 3 |
| 6 | Free consultation; who assigns the trainer | Free call; admin assigns | Phase 3 |
| 7 | Client counts by branch | Online total only | Phase 4 |
| 8 | AI model | Test the spec's two candidates | Phase 4 |
| 9 | WhatsApp number for handoffs | None; setting left empty | Phase 1 links, Phase 4 chat |
| 10 | Terms & Conditions text | Page marked "awaiting text" | **Launch** |
| 11 | Legal review; under-18s | 18+ only | **Launch** |

**Also needed from LMF before launch:** real photos, coach names and bios, written testimonial consent, confirmed timings, invoice and tax details, privacy and refund text, domain, and ownership of the Razorpay, Supabase, Vercel and SMS accounts. Phone codes in India need sender and template (DLT) registration, so start that early.
