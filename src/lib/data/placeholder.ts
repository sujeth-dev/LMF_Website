// Starting content. `npm run seed:build` writes supabase/seed.sql from this file,
// so the database seed and the offline preview are always the same.
// Everything marked is_placeholder comes from the design and awaits LMF.
import { onlinePrograms } from "../../content/programs.ts";
import type { Branch, Faq, LegalText, Plan, SiteFact, Trainer } from "./types.ts";

const id = (group: number, n: number) =>
  `00000000-0000-4000-8000-${String(group).padStart(4, "0")}${String(n).padStart(8, "0")}`;

export const siteFacts: SiteFact[] = [
  { key: "phone", value: "+919886781967", is_placeholder: false },
  { key: "years_in_bengaluru", value: "12+", is_placeholder: true },
  { key: "google_rating", value: "4.6", is_placeholder: true },
  { key: "equipment", value: "Jerai equipment", is_placeholder: true },
  { key: "offer", value: "Founding member pricing", is_placeholder: true },
  { key: "contract_policy", value: "No long-term contracts", is_placeholder: true },
];

export const branches: Branch[] = [
  {
    id: id(1, 1), slug: "kammanahalli", name: "Kammanahalli", area: "Venkateshappa Layout",
    address: null, postal_code: "560033", city: "Bengaluru",
    maps_query: "Leon Maestro de Fitness Kammanahalli Bengaluru",
    opens_at: "05:00:00", closes_at: "22:00:00", phone: null, is_flagship: true, sort: 1, is_placeholder: true,
  },
  {
    id: id(1, 2), slug: "hrbr-layout", name: "HRBR Layout", area: "Kalyan Nagar",
    address: null, postal_code: "560043", city: "Bengaluru",
    maps_query: "Leon Maestro de Fitness HRBR Layout Bengaluru",
    opens_at: "05:00:00", closes_at: "22:00:00", phone: null, is_flagship: false, sort: 2, is_placeholder: true,
  },
];

const months = (n: number) => `${n} month${n === 1 ? "" : "s"}`;
const gymInclusions = ["Both branches", "Coach on the floor", "No long-term contract"];

// Obvious test amounts, so checkout can be tried on previews. LMF has not set online prices.
const testPrice = { 1: 1111, 3: 3333, 6: 6666 };

export const plans: Plan[] = [
  ...([[1, 1600], [3, 3850], [6, 6900], [12, 8500]] as const).map(([m, price], i) => ({
    id: id(2, i + 1), slug: `gym-${m}-month`, type: "gym" as const, program_slug: null,
    name: `Gym membership, ${months(m)}`, duration_months: m, price_inr: price,
    inclusions: gymInclusions, highlight: m === 12 ? "Best value" : null, sort: i + 1, is_placeholder: true,
  })),
  ...onlinePrograms.flatMap((p, pi) =>
    ([1, 3, 6] as const).map((m, i) => ({
      id: id(3, pi * 10 + i + 1), slug: `${p.slug}-${m}-month`, type: "online" as const, program_slug: p.slug,
      name: `${p.name}, ${months(m)}`, duration_months: m, price_inr: testPrice[m],
      inclusions: [`${m * 4} weeks of coaching`, "Plan updated as you progress", "Coach check-ins and WhatsApp support"],
      highlight: m === 3 ? "Recommended" : null, sort: pi * 10 + i + 1, is_placeholder: true,
    })),
  ),
];

const answers = (section: string, first: number, list: [string, string][]): Faq[] =>
  list.map(([question, answer], i) => ({ id: id(4, first + i), section, question, answer, sort: first + i, is_placeholder: true }));

export const faqs: Faq[] = [
  ...answers("online", 1, [
    ["How does online coaching work?", "You answer a short intake, your coach builds your plan, and you train on your own schedule. Your coach reviews your progress and updates the plan."],
    ["Do I need a gym?", "No. Plans can be written for home, a gym or both. Tell us what equipment you have."],
    ["How do check-ins happen?", "Once a week, in the member portal. Your coach reads it, replies and updates your plan when it needs to change."],
    ["Can I switch programs later?", "Yes. Talk to your coach and they move you to the program that fits."],
  ]),
  // Answered by the chat only. They describe how this website works; LMF still has to approve the wording.
  ...answers("chat", 11, [
    ["How do I join online coaching?", "Choose a program and length on the Programs and pricing page, enter your details, read and accept the health waiver, and pay."],
    ["What happens after I pay?", "Log in with the same email you paid with and fill in your profile. LMF then assigns your trainer, who writes your plan."],
    ["How do I join the gym?", "Book a visit or send an enquiry on this website, and LMF contacts you."],
    ["I'm a beginner, can I join?", "Yes. You tell us your training experience when you set up your profile, and your coach plans around it."],
    ["Is there an age limit?", "Online coaching is for people aged 18 and over."],
    ["How do I renew?", "Open Membership in the member portal and press Renew. The new plan starts the day after your current one ends."],
    ["I paid but it shows pending.", "The Membership page shows the latest status. If money has left your account, please contact LMF before paying again."],
  ]),
];

const coach = (n: number, branch: number, rest: Partial<Trainer>): Trainer => ({
  id: id(5, n), slug: `trainer-${n}`, display_name: "[Trainer name]",
  title: `Coach · ${branches[branch].name}`, branch_id: branches[branch].id,
  years_experience: null, specialisms: ["Specialism"], program_slugs: [], bio: null,
  photo_path: null, is_manager: false, sort: n, is_placeholder: true, ...rest,
});

export const trainers: Trainer[] = [
  coach(1, 0, { title: "Fitness manager · Kammanahalli", is_manager: true, program_slugs: ["lean-fit", "model-fit"] }),
  coach(2, 1, { title: "Fitness manager · HRBR Layout", is_manager: true, program_slugs: ["bear-build", "athlete-fit"] }),
  coach(3, 0, { program_slugs: ["longevity-fit"] }),
  coach(4, 0, { specialisms: ["Weight loss", "Strength and conditioning"] }),
  coach(5, 1, {}),
  coach(6, 0, {}),
  coach(7, 1, {}),
];

// Exact wording from LMF-FINAL-PLAN.md, section 3.1. A test compares the two.
export const legalTexts: LegalText[] = [
  {
    id: id(6, 1),
    type: "waiver",
    version: "2026-12-25",
    title: "Health Disclaimer & Liability Waiver",
    body: [
      "By purchasing and participating in any fitness program offered by Leon Maestro de Fitness (LMF), you acknowledge that physical exercise and fitness activities involve inherent risks.",
      "You agree to disclose any existing medical conditions, injuries or health concerns and obtain medical clearance where necessary before participation.",
      "LMF, its trainers, employees and management shall not be held liable for injuries, illnesses, accidents, medical complications or other adverse incidents arising from inherent exercise risks, undisclosed medical conditions, improper exercise execution, misuse of equipment or failure to follow instructions, except where liability cannot lawfully be excluded.",
      "LMF's fitness and nutritional guidance is not a substitute for professional medical advice.",
    ].join("\n\n"),
    consent_label:
      "I have read, understood and agreed to the Health Disclaimer, Liability Waiver and Terms & Conditions. I voluntarily choose to participate in the fitness program and acknowledge its associated risks.",
    is_placeholder: false,
    published_at: "2026-12-25T00:00:00+05:30",
  },
  {
    id: id(6, 2),
    type: "terms",
    version: "awaiting-lmf",
    title: "Awaiting LMF text",
    body: "LMF has not supplied the Terms & Conditions yet. This text stands in for them on previews, so checkout can be tested. It is never used in production.",
    consent_label: null,
    is_placeholder: true,
    published_at: "2026-12-25T00:00:00+05:30",
  },
];
