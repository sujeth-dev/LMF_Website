import "server-only";
import { cache } from "react";
import { addDays, today, weekOf, type reviewResults } from "./format";
import type { WorkoutLog } from "./lifts";
import { sessionClient } from "./supabase";

// Reads for the portals. Everything runs as the signed-in person, so the database
// returns a trainer's own clients, a client's own rows, or everything for an admin.

export type ClientStatus = "active" | "paused" | "ended" | "no_plan" | "inactive";
export type ClientRow = {
  id: string; name: string; email: string | null; phone: string | null; created_at: string; search: string;
  status: ClientStatus; paused_until: string | null; membership_id: string | null; plan_id: string | null; plan_name: string | null;
  program_slug: string | null; duration_months: number | null; starts_on: string | null; ends_on: string | null; days_left: number;
  trainer_id: string | null; trainer_name: string | null; latest_weight: number | null; start_weight: number | null; weight_lost: number | null;
  goal: string | null; last_check_in: string | null; weeks_due: number; weeks_done: number; missed_last: boolean;
};
export type CheckIn = {
  id: string; client_id: string; week_start: string; weight_kg: number; photo_path: string | null; note: string;
  entered_by: "client" | "trainer"; reviewed_at: string | null; created_at: string;
};
export type Review = { check_in_id: string; client_id: string; result: keyof typeof reviewResults; note: string | null };
export type WorkoutPlan = { client_id: string; type: "workout" | "diet"; content: string; file_path: string | null; updated_at: string; starts_on: string };
export type Numbers = {
  clients: number; active: number; ending: number; missed: number; no_trainer: number; weeks_due: number; weeks_done: number; to_review: number; renewals_month: number;
};

/** Stops the page instead of showing a wrong or empty figure. */
export async function must<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error || data === null) throw new Error(`Could not read the data: ${error?.message ?? "nothing returned"}`);
  return data;
}
export const portalDb = async () => (await sessionClient())!;

export const getNumbers = cache(async () => must<Numbers>((await portalDb()).rpc("portal_numbers")));

/** One definition of "ending this week", shared with portal_numbers in the database. */
export const isEnding = (c: ClientRow) => (c.status === "active" || c.status === "paused") && c.days_left <= 7;
export const hasPlan = (c: ClientRow) => c.status === "active" || c.status === "paused";

/** All clients this person may see. Read in pages, because the API returns at most 1,000 rows at a time. */
export const getClients = cache(async () => {
  const db = await portalDb();
  const all: ClientRow[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = await must<ClientRow[]>(db.from("client_overview").select("*").order("name").order("id").range(from, from + 999));
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
});

export const getClient = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data, error } = await (await portalDb()).from("client_overview").select("*").eq("id", id).limit(1).maybeSingle();
  if (error) throw new Error(`Could not read the client: ${error.message}`);
  return data as ClientRow | null;
});

export const getCheckIns = cache(async (clientId: string) =>
  must<CheckIn[]>((await portalDb()).from("check_ins").select("*").eq("client_id", clientId).order("week_start", { ascending: false }).limit(60)));

/** Newest first: of one client, or of all clients this trainer has. */
export const getReviews = cache(async (clientId?: string) => {
  const reviews = (await portalDb()).from("check_in_reviews").select("check_in_id,client_id,result,note");
  return must<Review[]>((clientId ? reviews.eq("client_id", clientId) : reviews).order("reviewed_at", { ascending: false }));
});

export const getWorkoutPlans = cache(async (clientId: string) => {
  const rows = await must<WorkoutPlan[]>((await portalDb()).from("workout_plans").select("client_id,type,content,file_path,updated_at,starts_on").eq("client_id", clientId));
  return { workout: rows.find((p) => p.type === "workout") ?? null, diet: rows.find((p) => p.type === "diet") ?? null };
});

/** Finished workouts, newest first. */
export const getWorkoutLogs = cache(async (clientId: string) =>
  must<WorkoutLog[]>((await portalDb()).from("workout_logs").select("week_start,day,title,lifts,done_on").eq("client_id", clientId)
    .order("done_on", { ascending: false }).order("created_at", { ascending: false }).limit(500)));

/** This week, then the weeks before it, newest first. */
export const recentWeeks = (n: number) => Array.from({ length: n }, (_, i) => addDays(weekOf(today()), -7 * i));
