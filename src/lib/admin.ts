import "server-only";
import { cache } from "react";
import type { Plan } from "./data/types";
import { must, portalDb, type Numbers } from "./portal";

export type AdminNumbers = Numbers & {
  new_leads: number; pending: Partial<Record<"signup" | "plan_change" | "pause" | "refund", number>>; unpaid: number; unpaid_inr: number; revenue_month_inr: number;
};
export type Lead = {
  id: string; name: string; phone: string; email: string | null; source: "form" | "chat" | "coach_first" | "lapsed"; status: LeadStatus; interest: "online" | "gym" | null;
  program_slug: string | null; branch_slug: string | null; goal: string | null; preferred_time: string | null; message: string | null; notes: string | null; client_id: string | null; created_at: string;
};
export type LeadStatus = "new" | "contacted" | "trial" | "joined" | "lapsed";
export type PaymentRow = {
  id: string; client_id: string | null; order_id: string; name: string; phone: string; plan_id: string; plan_name: string; duration_months: number; kind: string; amount_inr: number;
  status: "paid" | "due" | "failed" | "refunded"; provider: string; provider_payment_id: string; at: string; open: boolean; refund_asked: boolean;
};
export type TrainerRow = { id: string; user_id: string; display_name: string; title: string; active: boolean; capacity: number; whatsapp_number: string | null };
export type AdminPlan = Plan & { active: boolean };
export type Report = {
  revenue: number; refunded: number; new_clients: number; renewals: number; cancellations: number; leads: number; leads_joined: number;
  months: { month: string; revenue: number }[];
  plans: { name: string; clients: number; sold: number; revenue: number; finished: number; renewed: number }[];
  trainers: { id: string; name: string; clients: number; finished: number; renewed: number; weeks_due: number; weeks_done: number; avg_weight_lost: number | null }[];
};

export const getAdminNumbers = cache(async () => must<AdminNumbers>((await portalDb()).rpc("admin_numbers")));

export const getOnlinePlans = cache(async () =>
  must<AdminPlan[]>((await portalDb()).from("plans").select("*").eq("type", "online").order("sort").order("duration_months")));

/** People with a trainer login. Coaches shown on the website without a login are not listed here. */
export const getTrainers = cache(async (): Promise<TrainerRow[]> => {
  const db = await portalDb();
  const [people, settings] = await Promise.all([
    must<Omit<TrainerRow, "capacity" | "whatsapp_number">[]>(db.from("trainers").select("id,user_id,display_name,title,active").not("user_id", "is", null).order("display_name")),
    must<{ trainer_id: string; capacity: number; whatsapp_number: string | null }[]>(db.from("trainer_settings").select("*")),
  ]);
  return people.map((t) => {
    const s = settings.find((x) => x.trainer_id === t.id);
    return { ...t, capacity: s?.capacity ?? 0, whatsapp_number: s?.whatsapp_number ?? null };
  });
});

export const getReport = async (from: string, to: string, trainer: string | null) =>
  must<Report>((await portalDb()).rpc("admin_report", { p_from: from, p_to: to, p_trainer: trainer }));
