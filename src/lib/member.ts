import "server-only";
import { cache } from "react";
import { getPlans } from "./data";
import { daysBetween, today } from "./format";
import { sessionClient } from "./supabase";

type Membership = { id: string; plan_id: string; starts_on: string; ends_on: string; status: "active" | "paused" | "ended" };
type Payment = { id: string; membership_id: string | null; amount_inr: number; status: "paid" | "due" | "failed" | "refunded"; created_at: string };

/** Names of every plan, including ones no longer on sale. */
const planNames = cache(async () => new Map((await getPlans()).map((p) => [p.id, p])));

/** The signed-in member's plans and payments. The database returns only their own rows. */
export const getMembership = cache(async () => {
  const db = (await sessionClient())!;
  const [memberships, payments, plans] = await Promise.all([
    db.from("memberships").select("id,plan_id,starts_on,ends_on,status").order("starts_on"),
    db.from("payments").select("id,membership_id,amount_inr,status,created_at").order("created_at", { ascending: false }),
    planNames(),
  ]);
  if (memberships.error || payments.error) throw new Error("Could not read the membership");
  const now = today();
  const live = (memberships.data as Membership[]).filter((m) => m.status !== "ended" && m.ends_on >= now);
  const current = live.find((m) => m.starts_on <= now) ?? live[0] ?? null;
  return {
    current,
    next: live.filter((m) => m !== current),
    last: (memberships.data as Membership[]).at(-1) ?? null,
    endsOn: live.at(-1)?.ends_on ?? null,
    daysLeft: live.length ? daysBetween(now, live.at(-1)!.ends_on) : 0,
    payments: (payments.data as Payment[]).map((p) => ({ ...p, plan: (memberships.data as Membership[]).find((m) => m.id === p.membership_id)?.plan_id })),
    plan: (id?: string | null) => (id ? plans.get(id) : undefined),
  };
});
