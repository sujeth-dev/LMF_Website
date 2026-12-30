"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "./action-state";
import { requireMember } from "./auth";
import { checkInSchema, readForm } from "./check-in";
import { storeFile } from "./files";
import { today, weekOf } from "./format";
import { getClient, getWorkoutPlans, portalDb } from "./portal";
import { readWeek, splitExercise } from "./week-plan";

const no = (message: string): ActionState => ({ ok: false, message });
const failed = no("We could not save this. Please try again.");

/** This week's check-in. The database allows one per week, only for a running plan. */
export async function sendCheckIn(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireMember();
  const parsed = checkInSchema.safeParse(readForm(form, "weight", "note"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const photo = await storeFile(form.get("photo"), viewer.id, "check-ins");
  if (photo.error) return no(photo.error);
  const { error } = await (await portalDb()).from("check_ins").insert({
    client_id: viewer.id, week_start: weekOf(today()), weight_kg: parsed.data.weight, note: parsed.data.note, photo_path: photo.path, entered_by: "client",
  });
  if (error?.code === "23505") return no("This week's check-in is already in.");
  if (error?.code === "42501") return no("Check-ins open while your plan is running.");
  if (error) return failed;
  revalidatePath("/member", "layout");
  return { ok: true, message: "Check-in sent to your trainer." };
}

/** Saves one finished workout of this week, with the weights used. Names come from the plan, not from the browser. */
export async function finishWorkout(week: string, day: number, weights: Record<string, number>): Promise<ActionState> {
  const viewer = await requireMember();
  if (week !== weekOf(today())) return no("A new week has started. Reload the page.");
  if ((await getClient(viewer.id))?.status !== "active") return no("You can save workouts while your plan is running.");
  const plan = readWeek((await getWorkoutPlans(viewer.id)).workout?.content ?? "");
  const title = plan.days[day]?.trim();
  if (!title) return no("Your plan has changed. Reload the page.");
  const names = plan.exercises[day].map((x) => splitExercise(x).name);
  const lifts = Object.fromEntries(Object.entries(weights ?? {}).filter(([name, kg]) => names.includes(name) && typeof kg === "number" && kg > 0));
  if (Object.values(lifts).some((kg) => kg > 500)) return no("Check the weights. The most you can enter is 500 kg.");
  const { error } = await (await portalDb()).from("workout_logs").insert({ client_id: viewer.id, week_start: week, day, title, lifts });
  if (error && error.code !== "23505") return failed; // 23505: already saved, from another tab.
  revalidatePath("/member", "layout");
  return { ok: true, message: "Workout saved. Your trainer can see it." };
}

export async function undoWorkout(week: string, day: number): Promise<ActionState> {
  const viewer = await requireMember();
  const { error } = await (await portalDb()).from("workout_logs").delete().eq("client_id", viewer.id).eq("week_start", week).eq("day", day);
  if (error) return failed;
  revalidatePath("/member", "layout");
  return { ok: true, message: "Workout open again." };
}

const requestSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("pause"), days: z.coerce.number({ error: "Choose how long." }).int().min(1, "Choose how long.").max(90, "A pause can be up to 90 days."), reason: z.string().trim().max(500) }),
  z.object({ type: z.literal("refund"), payment: z.uuid("Choose a payment."), reason: z.string().trim().min(1, "Tell us why, in a line.").max(500) }),
  z.object({ type: z.literal("plan_change"), plan: z.uuid("Choose a plan."), reason: z.string().trim().max(500) }),
]);

/** Pause, refund and plan changes wait for an admin. */
export async function askAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireMember();
  const parsed = requestSchema.safeParse(readForm(form, "type", "days", "payment", "plan", "reason"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const r = parsed.data;
  const { error } = await (await portalDb()).from("pending_actions").insert({
    type: r.type, client_id: viewer.id, reason: r.reason,
    pause_days: r.type === "pause" ? r.days : null, payment_id: r.type === "refund" ? r.payment : null, plan_id: r.type === "plan_change" ? r.plan : null,
  });
  if (error?.code === "23505") return no("You already have a request like this waiting.");
  if (error) return failed;
  revalidatePath("/member", "layout");
  return { ok: true, message: "Request sent. LMF will reply to you." };
}
