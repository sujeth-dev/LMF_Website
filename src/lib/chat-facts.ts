import "server-only";
import { onlinePrograms, programBySlug } from "@/content/programs";
import { getBranches, getFacts, getFaqs, getPlans } from "./data";
import { clock, displayPhone, months, rupees } from "./format";

/** Everything the assistant may state, read the same way as the pages, so the two cannot disagree. */
export async function chatFacts() {
  const [facts, branches, plans, faqs] = await Promise.all([getFacts(), getBranches(), getPlans(), getFaqs()]);
  const priced = plans.filter((p) => p.price_inr);
  const price = (p: (typeof plans)[number]) => `${months(p.duration_months)} ${rupees(p.price_inr!)}`;
  const part = (title: string, lines: (string | false | null | undefined)[]) => {
    const kept = lines.filter(Boolean);
    return kept.length ? `${title}\n${kept.map((l) => `- ${l}`).join("\n")}` : "";
  };
  return [
    part("Branches", branches.map((b) => `${b.name}, ${[b.address, b.area, b.city, b.postal_code].filter(Boolean).join(", ")}${b.opens_at && b.closes_at ? `. Open ${clock(b.opens_at)} to ${clock(b.closes_at)}` : ""}`)),
    part("Online coaching programs", onlinePrograms.map((p) => {
      const list = priced.filter((x) => x.program_slug === p.slug);
      return `${p.name}. Goal: ${p.goal}. ${p.detail} For: ${p.forWho.join("; ")}. Prices: ${list.length ? list.map(price).join(", ") : "not set yet"}`;
    })),
    part("Gym membership prices", priced.filter((p) => p.type === "gym").map(price)),
    part("Included", [
      plans.find((p) => p.type === "online" && programBySlug(p.program_slug))?.inclusions.slice(1).join(", ").replace(/^/, "Online plans: "),
      plans.find((p) => p.type === "gym")?.inclusions.join(", ").replace(/^/, "Gym membership: "),
    ]),
    part("Contact", [facts.phone && `Phone ${displayPhone(facts.phone)}`, facts.contract_policy]),
    part("Questions and answers", faqs.map((f) => `${f.question} ${f.answer}`)),
    part("Pages", ["Plans and prices: Plans page", "Buy a plan: Plans page, choose a plan", "Visit a branch: Locations page", "Members renew, ask for a pause or a plan change: Membership page in the portal", "Members send check-ins: Progress page in the portal"]),
  ].filter(Boolean).join("\n\n");
}
