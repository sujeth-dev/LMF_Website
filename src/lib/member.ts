import "server-only";
import { cache } from "react";
import type { Plan } from "./data/types";
import { daysBetween, today } from "./format";
import { getClient, must } from "./portal";
import { sessionClient } from "./supabase";

type Membership = { id: string; plan_id: string; starts_on: string; ends_on: string; status: "active" | "paused" | "ended"; created_at: string };
type Payment = { id: string; membership_id: string | null; amount_inr: number; status: "paid" | "due" | "failed" | "refunded"; created_at: string };

/** Names of every plan, including ones no longer on sale. */
const planNames = cache(async () => {
  const plans = await must<Plan[]>((await sessionClient())!.from("plans").select("*").eq("type", "online"));
  return new Map(plans.map((p) => [p.id, p]));
});

/** The signed-in member's plans and payments. The database returns only their own rows. */
export const getMembership = cache(async () => {
  const db = (await sessionClient())!;
  const [memberships, payments, plans] = await Promise.all([
    db.from("memberships").select("id,plan_id,starts_on,ends_on,status,created_at").order("starts_on"),
    db.from("payments").select("id,membership_id,amount_inr,status,created_at").order("created_at", { ascending: false }),
    planNames(),
  ]);
  if (memberships.error || payments.error) throw new Error("Could not read the membership");
  const now = today();
  const live = (memberships.data as Membership[]).filter((m) => m.status !== "ended" && m.ends_on >= now);
  const current = live.find((m) => m.starts_on <= now) ?? live[0] ?? null;
  return {
    all: memberships.data as Membership[],
    current,
    next: live.filter((m) => m !== current),
    last: (memberships.data as Membership[]).at(-1) ?? null,
    endsOn: live.at(-1)?.ends_on ?? null,
    daysLeft: live.length ? daysBetween(now, live.at(-1)!.ends_on) : 0,
    payments: (payments.data as Payment[]).map((p) => ({ ...p, plan: (memberships.data as Membership[]).find((m) => m.id === p.membership_id)?.plan_id })),
    plan: (id?: string | null) => (id ? plans.get(id) : undefined),
  };
});

/** The member's own row of shared figures, their trainer's WhatsApp number and any payment link still to use. */
export const getMemberHome = cache(async (id: string) => {
  const db = (await sessionClient())!;
  const me = (await getClient(id))!;
  const [coach, links, requests, m] = await Promise.all([
    me.trainer_id ? db.from("trainer_settings").select("whatsapp_number").eq("trainer_id", me.trainer_id).limit(1).maybeSingle() : { data: null },
    must<{ id: string; plan_id: string; created_at: string; expires_at: string }[]>(db.from("payment_links").select("id,plan_id,created_at,expires_at").eq("client_id", id).order("created_at", { ascending: false }).limit(5)),
    must<{ id: string; type: string; status: string; created_at: string }[]>(db.from("pending_actions").select("id,type,status,created_at").eq("client_id", id).order("created_at", { ascending: false }).limit(10)),
    getMembership(),
  ]);
  // A link is used once its plan has been bought.
  const link = links.find((l) => l.expires_at > new Date().toISOString() && !m.all.some((x) => x.plan_id === l.plan_id && x.created_at > l.created_at));
  return { me, whatsapp: coach.data?.whatsapp_number as string | undefined, link: link ? { ...link, plan: m.plan(link.plan_id) } : null, requests: requests.filter((r) => r.type !== "signup") };
});
