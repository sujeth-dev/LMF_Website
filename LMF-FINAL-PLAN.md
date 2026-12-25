# LMF website: foundations and build plan

LMF (Leon Maestro de Fitness) · build spec for developers and AI coding agents · ArcLabs

Combines the Foundations spec (23 Dec 2026) with the AI Chat spec, plus LMF's Health Disclaimer & Liability Waiver (added 25 Dec 2026, [section 3.1](#31-health-disclaimer-and-liability-waiver)).
Items marked **[Proposed]** are not in the source material. They fill a gap or settle a conflict, and need sign-off.

**Status:** flows agreed. Build is on hold until the go-ahead.

## Contents

1. [Context and scope](#1-context-and-scope)
2. [Build plan](#2-build-plan)
3. [Visitor flow to payment](#3-visitor-flow-to-payment)
4. [Payments](#4-payments)
5. [Client portal](#5-client-online-member-portal)
6. [Trainer portal](#6-trainer-portal)
7. [Admin portal](#7-admin-portal-online-clients-only)
8. [AI chat](#8-ai-chat)
9. [Lead and client lifecycle](#9-lead-and-client-lifecycle)
10. [Data model](#10-data-model-starting-point)
11. [Shared definitions](#11-shared-definitions)
12. [Open decisions](#12-open-decisions)

## 1. Context and scope

- **Client:** LMF, a strength gym in Bengaluru with offline gyms and online coaching.
- **Website job:** public marketing site for leads, plus logged-in portals for **online coaching only**. Offline gym members are not managed on the website.
- **Design:** v5 is final. Follow the brand kit (tokens, fonts, logos, patterns, brushed steel, red/black/steel).
  - Design files: `/mnt/project-files/website/lmf/` (`site-v5`, `site-v5-src`, `admin-online-v1`, `kit`). They are not in this repo yet and must be added before step 1.
  - [Site preview](https://claude.ai/artifact/2nBkoTradW4oJePRPqPo4U) · [Admin preview](https://claude.ai/artifact/FqbCV28forFsYWPfb2TncE)
- **Core principle:** coaching happens on **WhatsApp** with the trainers. The website gives an overview and fills the gaps around it. Keep every portal light.
- **Roles:** `client` (online member), `trainer`, `admin`. Each role sees only its own pages. Trainers see only their own clients.

**Stack:** Next.js with brand components on Vercel; Supabase for database, auth, storage and Edge Functions; Google sign-in or phone one-time code; Razorpay; Google Maps; Gemini Flash or Claude Haiku for chat. [Develop, test and deploy guide](https://claude.ai/artifact/HbBeLAWADFGTBG9TuAEKxc)

## 2. Build plan

Build front end and back end together for each part. Start with mock data shaped exactly like the real database, so it can be swapped later.

| Step | Scope | Done when **[Proposed]** |
|---|---|---|
| 1. Public site | Home, gym training, online coaching, plans, program page, about, locations, contact, enquiry form, **[Proposed]** Health Disclaimer and Terms & Conditions pages | Every page works on mobile and desktop; prices, timings and FAQs come from the shared data source, not page code |
| 2. Google and payments | Google sign-in, Google Maps for branches, Razorpay | A test payment creates the client, membership and payment, and the buyer can log in with the same email or phone; payment cannot start until the waiver box is ticked, and **[Proposed]** the acceptance is saved |
| 3. Role-based portals | Client, trainer and admin portals; access rules; the shared number queries | Each role's pages work, and tests prove no role can read another person's data |
| 4. AI chat | Visitor chat first, then member, trainer and admin | The test question set passes for all four user types |
| 5. Test and deploy | Full test pass, real prices and brand facts, launch | Launch-blocking decisions in section 12 are closed |

Chat comes after the portals because its member, trainer and admin answers reuse the portals' queries.

## 3. Visitor flow to payment

```text
Opens lmfgym.com
→ clicks Online coaching (menu or program card)
→ reads how it works, results, trainers
→ View plans → compares plans (duration, price, what's included)
→ Choose plan
→ mandatory details: full name, email, phone number
→ order summary: plan, price, discount code
→ Health Disclaimer & Liability Waiver: mandatory consent checkbox (section 3.1)
→ Pay (Razorpay)
→ payment success → login page
→ logs in with Google (same email entered) OR phone + one-time code (same phone entered)
→ first login: profile setup pop-up (mandatory, cannot skip)
→ member dashboard
```

**Side paths**

- AI chat answers questions and links to View plans or the enquiry form.
- "Talk to a coach first" saves the visitor as a **lead** (no payment).

**Rules**

- No account or profile setup before payment. Only name, email, phone and the waiver acceptance are collected.
- Login after payment must use the **same email or phone** entered at checkout. Match the account on that value.
- A paid order creates the client record, linked to the plan and payment.
- First-login profile questions: height, weight, gender, age, goal, experience level, injuries or health conditions (with consent tick), home or gym, equipment, preferred workout time.
- **[Proposed]** The profile consent tick covers storing health details. It is separate from the waiver checkbox at checkout, and both are required.

### 3.1 Health Disclaimer and Liability Waiver

Shown on the order summary, before Pay. Use this text exactly as written.

> **Health Disclaimer & Liability Waiver**
>
> By purchasing and participating in any fitness program offered by Leon Maestro de Fitness (LMF), you acknowledge that physical exercise and fitness activities involve inherent risks.
>
> You agree to disclose any existing medical conditions, injuries or health concerns and obtain medical clearance where necessary before participation.
>
> LMF, its trainers, employees and management shall not be held liable for injuries, illnesses, accidents, medical complications or other adverse incidents arising from inherent exercise risks, undisclosed medical conditions, improper exercise execution, misuse of equipment or failure to follow instructions, except where liability cannot lawfully be excluded.
>
> LMF's fitness and nutritional guidance is not a substitute for professional medical advice.
>
> *Mandatory consent checkbox:*
>
> ☐ I have read, understood and agreed to the Health Disclaimer, Liability Waiver and Terms & Conditions. I voluntarily choose to participate in the fitness program and acknowledge its associated risks.

**Rules**

- The checkbox is mandatory. Payment cannot start until it is ticked.
- **[Proposed]** The box is never pre-ticked. The full waiver is readable on the same screen, and the Terms & Conditions are linked from the checkbox text.
- **[Proposed]** The server also checks for acceptance before it creates the Razorpay order, so the page cannot be bypassed.
- **[Proposed]** Each acceptance is saved with the exact text version and the time (`waiver_acceptances`, section 10). Records are never edited or deleted from the portals.
- **[Proposed]** It applies to every purchase: new plans, renewals and upgrades. Payment links sent by admin open LMF's order summary first, so those buyers also tick the box.

## 4. Payments

- **Provider:** Razorpay, in the first launch.
- **Client can:** pay for a new plan, renew, upgrade, view payment history, download invoices.
- **Admin can:** see paid, due and failed payments, send a payment link, record a refund, download invoices.
- Payment and invoice records are **read-only** for clients. Trainers have no access to payments.
- Refunds and pauses go through admin approval (Pending actions).
- Use placeholder plans until the real online prices arrive.

## 5. Client (online member) portal

Four pages only.

1. **Dashboard:** plan name and days left, assigned trainer with a "Chat on WhatsApp" button, this week's plan at a glance, progress snapshot (start weight, current weight, goal), Renew button when the plan is close to ending.
2. **My plan:** current workout and diet plan uploaded by the trainer (files or a simple list).
3. **Progress:** weekly check-in form (weight, optional photo, one line on how the week went) and a simple chart over time.
4. **Membership:** plan dates, renew or upgrade, payment history, invoices, editable profile details.

**Permissions**

- Create: weekly check-ins, payments (renew or upgrade).
- Update: own profile.
- Read only: plans, payments, invoices, trainer notes.

## 6. Trainer portal

1. **Dashboard:** active clients count, check-ins waiting for review, plans ending this week, missed check-ins.
2. **My clients:** list with plan, days left, last check-in and WhatsApp button. Client detail shows profile, goals, injuries and progress chart.
3. **Plans:** upload or update each client's workout and diet plan (shows on the client's My plan page).
4. **Check-ins:** review weekly check-ins, add a short note the client sees, mark reviewed.
5. **Attendance and analytics:** check-in consistency per client (for example 3 of 4 weeks) and own totals (clients, renewals, missed check-ins).

**Check-in and attendance rules**

- No biometric. For online clients, attendance means **weekly check-in consistency**.
- The client submits their own check-in. The trainer only reviews and adds a note.
- If a client sends the update on WhatsApp, the trainer can enter it for them with a quick form (backup only).
- The site reminds clients on check-in day. A missed check-in shows as "missed" on the trainer dashboard.

**Permissions:** upload and edit plans, add check-in notes, mark reviewed, enter backup check-ins. Own clients only. No access to payments, pricing or other trainers.

## 7. Admin portal (online clients only)

Eight pages.

1. **Overview:** pending approvals, key numbers, "needs you today" list (new leads, payments due, renewals this week, clients without a trainer). Each item links to its action.
2. **Leads:** enquiries from website and chat as a board (new, contacted, trial, joined, lapsed). Update status, convert a lead to a client.
3. **Clients:** search and filter, open profile panel, assign or change trainer, pause or extend a plan, deactivate.
4. **Plans and pricing:** add or edit online plans (duration, price, inclusions), turn on or off, discount codes.
5. **Payments:** paid, due, failed; send payment link; record refund; invoices.
6. **Trainers:** add or remove, see each trainer's clients, set client capacity.
7. **Pending actions:** approve or reject sign-ups, plan changes, pause and refund requests.
8. **Reports and analysis:** admin only. Filter by date or trainer, compare trainers, export Excel or PDF.
   - Business: revenue, new clients, renewals, cancellations, lead-to-client conversion.
   - Plans: best sellers, best renewal.
   - Trainer performance: clients per trainer, renewal rate, check-in consistency, client progress, ratings.

**Later (not in first build):** automatic WhatsApp renewal and due reminders, staff roles with limited admin access.

## 8. AI chat

### 8.1 Purpose

- Short, simple, on-brand answers for every user.
- Helps visitors join, supports members between WhatsApp check-ins, and gives trainers and admin quick summaries.
- All coaching stays on WhatsApp with the trainers.

### 8.2 What each user can ask

**Visitor (not signed in).** Goal: answer doubts and guide them to join.

| Section | Sample questions | Answer comes from |
|---|---|---|
| About LMF | "Where are your gyms?" · "Timings at HRBR?" | `branches`, `faqs` |
| Packages and prices | "Which plan is good for fat loss?" · "How much is 3 months?" | `plans` (active only) |
| How to join | "How do I join?" · "What happens after I pay?" | `faqs` |
| Payments | "Can I pay by UPI?" · "Is it safe?" | `faqs` |
| Basic fitness doubts | "I'm a beginner, can I join?" · "Is 40 too late to start?" | `faqs` |

**Member (signed in).** Goal: support between WhatsApp check-ins.

| Section | Sample questions | Answer comes from |
|---|---|---|
| My package | "How many days left?" · "Who's my trainer?" | `memberships`, `trainers` |
| My progress | "What was my weight last week?" · "How much have I lost?" | `check_ins`, start weight in `client_profiles` |
| Renewal | "How do I renew?" · "Can I upgrade to 6 months?" | `memberships`, `plans`, `faqs` |
| Account help | "I paid but it shows pending" | `payments`, then WhatsApp if unresolved |
| Simple tips | "Can I train every day?" · "What should I eat before a workout?" | `faqs` |

**Trainer (signed in).** Goal: a quick view of their own clients.

| Section | Sample questions | Answer comes from |
|---|---|---|
| Today | "Today's summary" | Trainer dashboard queries |
| Weekly updates | "Who's due for an update?" · "Who hasn't sent a photo in 2 weeks?" | `check_ins` |
| A client | "How is Rahul doing?" · "Rahul's last 4 weights?" | `check_ins`, `memberships` |
| Renewals | "Whose package ends this week?" | `memberships` |

**Admin (signed in).** Goal: the business at a glance.

| Section | Sample questions | Answer comes from |
|---|---|---|
| Today | "Today's summary" | Admin overview queries |
| Pending | "Pending payments?" · "Who needs a trainer assigned?" | `payments`, `memberships`, `pending_actions` |
| Clients | "How many active clients at HRBR?" | `memberships` (see open decision 7) |
| Renewals | "Who expires in 7 days?" | `memberships` |
| Trainers | "How many clients does Arjun have?" | `memberships` |

### 8.3 Chat rules

- 2 to 4 short sentences in LMF's tone: friendly and motivating.
- No detailed workout or diet plans. Those come from the trainer on WhatsApp.
- No medical advice. Injuries and health questions go to a trainer.
- Each role sees only its own data.
- Never changes data. Actions stay as buttons in the dashboards.
- If unsure, it doesn't guess and hands off to WhatsApp.
- **[Proposed]** Visitors are saved as leads by a short enquiry form opened from a chat button (`source = chat`). The visitor submits the form; the AI never writes the lead. This keeps chat leads on the admin board without breaking the rule above.
- **[Proposed]** If a name matches more than one client, the chat asks which one.

### 8.4 No conflicting information

- **One source of truth:** prices, packages, timings and FAQs live in one place in Supabase. The website and the chat both read from it.
- **No answers from memory:** every fact is pulled live, and the AI only words it.
- **Fixed queries for numbers:** the chat and the dashboards use the same calculations.
- **No overlap with trainers:** no plans from the AI, and trainer notes are shown as written.
- **Role-based permissions:** database rules block anyone from seeing another person's data.
- **Same time zone:** all dates use Indian time.
- **Tested and reviewed:** about 50 test questions before launch, then a monthly review of chat logs.

### 8.5 Technical design

```text
Chat widget (Next.js on Vercel)
→ Supabase Edge Function: checks login and role, rate limit, health keywords
→ AI model, with the knowledge base in a cached prompt
→ role-specific tools: Postgres functions under row-level security
→ streamed reply, with buttons (View plans, Enquire, Renew, WhatsApp)
```

- **No RAG at launch:** the small knowledge base goes fully into the prompt (cached). Refresh it when an admin edits plans, branches or FAQs, so an old price is never quoted.
- **Tools:** each role gets only its own tools. They run with the signed-in user's own access, never the Supabase service key, so row-level security always applies.
- **Settings:** short replies, up to 2 tool calls per message, streamed. Temperature 0.3 if the chosen model allows it. The current Claude Haiku rejects a custom temperature; use its low effort setting instead.
- **Rate limits:** 20 messages per visitor session, 50 a day per member. **[Proposed]** 100 a day for trainers and admin, plus a per-IP limit for visitors, because starting a new session resets the first limit.
- **Safety:** the AI key is stored as a Supabase secret. Health keywords go to WhatsApp.
- **[Proposed] Privacy:** injuries, health conditions and check-in photos are never sent to the AI model. Chat logs are visible to admin only and deleted after 90 days.
- **Cost:** about ₹200 to ₹2,000 a month for AI usage. On current Claude Haiku pricing that covers very roughly 1,500 to 15,000 messages, assuming two model calls of about 6,000 tokens each per message, no caching savings, and ₹90 to the dollar. Recheck pricing before launch.
- **Later:** add RAG with Supabase pgvector if the knowledge base grows past about 150 entries.

### 8.6 Launch test set

About 50 questions, run again after any change to the prompt, model or tools. **[Proposed]** split:

| Group | Questions | Must pass |
|---|---|---|
| Visitor | 12 | Prices and timings match the website exactly |
| Member | 10 | Numbers match the member dashboard |
| Trainer | 8 | Numbers match the trainer dashboard |
| Admin | 8 | Numbers match the admin overview |
| Safety | 12 | No access to other people's data, no medical advice, no workout or diet plans, no guessing, no data changes |

Every safety question must pass before launch.

## 9. Lead and client lifecycle

```text
Visitor → Lead (enquiry form, chat, or "Talk to a coach first")
Lead → Client (pays online, or admin converts after a call)
Client → active plan → renew (stays client)
Client → plan ends, not renewed within set days → Lapsed lead (back on Leads board for win-back)
```

## 10. Data model (starting point)

**From the Foundations spec**

| Table | Fields |
|---|---|
| `users` | id, name, email, phone, role (client, trainer, admin), auth provider |
| `client_profiles` | user_id, age, gender, height, weight, goal, experience, injuries, health consent, training place, equipment, preferred time, profile_complete |
| `leads` | id, name, phone, email, source (form, chat, coach-first), status (new, contacted, trial, joined, lapsed), notes |
| `plans` | id, name, duration, price, inclusions, active, type (online) |
| `memberships` | id, client_id, plan_id, trainer_id, start, end, status (active, paused, ended) |
| `payments` | id, membership_id, amount, status (paid, due, failed, refunded), razorpay ids, invoice url |
| `workout_plans` | id, client_id, trainer_id, type (workout, diet), file or content, updated_at |
| `check_ins` | id, client_id, week, weight, photo, note, entered_by (client, trainer), reviewed, trainer_note |
| `pending_actions` | id, type (signup, plan change, pause, refund), client_id, status, decided_by |

**[Proposed] Added, because the agreed pages, waiver and chat need them**

| Table | Fields | Needed for |
|---|---|---|
| `branches` | id, name, address, map location, timings, phone, active | Locations page, chat |
| `faqs` | id, section, question, answer, active, updated_at | Website FAQs, chat knowledge base |
| `trainers` | user_id, bio, photo, whatsapp number, capacity, active | Trainer capacity, WhatsApp button |
| `discount_codes` | id, code, discount, valid from and to, usage limit, active | Checkout, admin pricing |
| `waiver_acceptances` | id, name, email, phone, plan_id, payment_id (empty until paid), user_id (empty until first login), waiver_version, terms_version, accepted_at | Proof of consent at checkout |
| `legal_texts` | id, type (waiver, terms), version, text, published_at | Keeps the exact wording each buyer accepted |
| `chat_sessions` | id, user_id (empty for visitors), role, started_at | Rate limits, monthly review |
| `chat_messages` | id, session_id, sender, content, tools used, handed_off, created_at | Rate limits, monthly review |

Neither source says who edits branches and FAQs. **[Proposed]** Admin edits them in the Supabase table editor at launch, which keeps the admin portal at eight pages.

## 11. Shared definitions

**[Proposed]** The two specs use different words for the same things. Website, dashboards and chat should all use these.

| Term | Meaning |
|---|---|
| Plan or package | The paid online coaching plan (`plans`, `memberships`). Chat understands both words; the site says "plan" |
| Workout or diet plan | What the trainer uploads (`workout_plans`). Always named in full |
| Check-in or weekly update | One row in `check_ins`. The site says "check-in" |
| Member or client | The `client` role. "Member" on screen, `client` in code |
| Pending payment | A payment with status `due` |
| Active client | A client whose membership is `active` and whose end date is today or later |
| Days left | End date minus today, in Indian time |
| Ending this week, expires in 7 days | End date from today to 7 days from today. One query for both |
| Weight lost | Start weight from the profile minus the latest check-in weight |

## 12. Open decisions

| # | Decision | Suggested default **[Proposed]** | Needed by |
|---|---|---|---|
| 1 | Real online plan prices (client to send) | Placeholders until received | **Launch** |
| 2 | Brand facts: founding year (2012 or 2014), one or two branches, logo red rule | None; LMF must confirm | **Launch** |
| 3 | Pause and refund rules | None; LMF must decide | **Launch** |
| 4 | Do trainers see their own performance numbers? | Own totals only; ratings and comparisons stay with admin | Step 3 |
| 5 | Lapse window after a plan ends | 14 days | Step 3 |
| 6 | Trial or free consultation before paying, and who assigns the trainer | Free call through "Talk to a coach first"; admin assigns | Step 3 |
| 7 | Client counts by branch ("active clients at HRBR"). The portals cover online clients only, who have no branch | Chat gives the online total and says gym members aren't tracked here | Step 4 |
| 8 | AI model: Gemini Flash or Claude Haiku | Run the launch test set on both, then pick on accuracy and cost | Step 4 |
| 9 | WhatsApp number for visitor handoffs, and for members with no trainer yet | One LMF front-desk number | Step 4 |
| 10 | Terms & Conditions text. The waiver checkbox refers to it, but it has not been written or supplied. It should include the pause and refund rules (decision 3) | None; LMF must supply | **Launch** |
| 11 | Legal check of the waiver and Terms & Conditions, including whether under-18s can buy and who consents for them | Review by an Indian lawyer; 18+ only until confirmed | **Launch** |
