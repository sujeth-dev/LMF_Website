"use server";
import { revalidatePath } from "next/cache";
import type { ActionState } from "./action-state";
import { requireRole } from "./auth";
import { checkInSchema, readForm } from "./check-in";
import { bucket, storeFile } from "./files";
import { getClient, getWorkoutPlans, portalDb, recentWeeks } from "./portal";
import { today, weekOf } from "./format";
import { dayNames, exerciseLines, meals, readDiet, readWeek, writeDiet, writeWeek } from "./week-plan";

const no = (message: string): ActionState => ({ ok: false, message });
const failed = no("We could not save this. Please try again.");

/** The client, only if this trainer may see them. */
async function ownClient(id: string) {
  await requireRole("trainer");
  return getClient(id);
}

export async function savePlan(clientId: string, type: "workout" | "diet", _: ActionState, form: FormData): Promise<ActionState> {
  const client = await ownClient(clientId);
  if (!client || !["workout", "diet"].includes(type)) return no("This client is not assigned to you.");
  const text = (name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n");
  const content = type === "workout" ? writeWeek({ days: dayNames.map((d) => text(d)), exercises: dayNames.map((d) => exerciseLines(text(`${d}-exercises`))), notes: text("notes") }) : writeDiet({ meals: meals.map((m) => exerciseLines(text(m))), notes: text("notes") });
  if (content.length > 6000) return no("This is too long. Put the full plan in a file instead.");
  const file = await storeFile(form.get("file"), clientId, "plans");
  if (file.error) return no(file.error);
  const db = await portalDb();
  const old = (await getWorkoutPlans(clientId))[type]?.file_path ?? null;
  const path = file.path ?? (form.get("remove_file") === "yes" ? null : old);
  if (!content && !path) return no("Write the plan or choose a file.");
  const { data: trainer } = await db.from("client_overview").select("trainer_id").eq("id", clientId).limit(1).maybeSingle();
  const { error } = await db.from("workout_plans").upsert(
    { client_id: clientId, trainer_id: trainer?.trainer_id, type, content, file_path: path, updated_at: new Date().toISOString(),
      ...(form.get("new_plan") === "yes" && { starts_on: weekOf(today()) }) },
    { onConflict: "client_id,type" },
  );
  // Only the file that lost its place goes: the old one after a save, the new one after a failure.
  const orphan = error ? file.path : old !== path ? old : null;
  if (orphan) await db.storage.from(bucket).remove([orphan]);
  if (error) return failed;
  revalidatePath("/trainer", "layout");
  return { ok: true, message: `${form.get("new_plan") === "yes" ? "New 4-week" : type === "workout" ? "Workout" : "Diet"} plan saved. ${client.name.split(" ")[0]} can see it now.` };
}

/** A trainer's own ready-made plan. Notes stay out: they are often about one person. */
export async function saveTemplate(type: "workout" | "diet", name: string, content: string): Promise<ActionState> {
  await requireRole("trainer");
  if (!["workout", "diet"].includes(type) || typeof name !== "string" || typeof content !== "string") return failed;
  const title = name.trim();
  if (!title || title.length > 60) return no("Give the plan a name of up to 60 letters.");
  const clean = type === "workout" ? writeWeek({ ...readWeek(content), notes: "" }) : writeDiet({ ...readDiet(content), notes: "" });
  if (!clean || clean.length > 6000) return no("There is no plan here to save yet.");
  const { error } = await (await portalDb()).from("plan_templates").insert({ type, name: title, content: clean });
  if (error?.code === "23505") return no("You already have a ready-made plan with this name.");
  if (error) return failed;
  revalidatePath("/trainer/plans");
  return { ok: true, message: `"${title}" is in your ready-made plans.` };
}

export async function removeTemplate(id: string): Promise<ActionState> {
  await requireRole("trainer");
  const { error } = await (await portalDb()).from("plan_templates").delete().eq("id", id);
  if (error) return failed;
  revalidatePath("/trainer/plans");
  return { ok: true, message: "Removed from your ready-made plans." };
}

export async function reviewCheckIn(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("trainer");
  const note = String(form.get("trainer_note") ?? "").trim();
  if (note.length > 1000) return no("Please keep the note under 1,000 letters.");
  const { data, error } = await (await portalDb()).from("check_ins").update({ trainer_note: note || null, reviewed_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data?.length) return failed;
  revalidatePath("/trainer", "layout");
  return { ok: true, message: note ? "Reviewed. The client can see your note." : "Marked as reviewed." };
}

/** For a client who sent their weight some other way. */
export async function addCheckIn(_: ActionState, form: FormData): Promise<ActionState> {
  const values = readForm(form, "client", "week", "weight", "note");
  const client = await ownClient(values.client);
  if (!client) return no("Choose a client.");
  if (!recentWeeks(5).includes(values.week)) return no("Choose a week.");
  const parsed = checkInSchema.safeParse(values);
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const { error } = await (await portalDb()).from("check_ins").insert({ client_id: client.id, week_start: values.week, weight_kg: parsed.data.weight, note: parsed.data.note, entered_by: "trainer" });
  if (error?.code === "23505") return no("That week already has a check-in.");
  if (error) return failed;
  revalidatePath("/trainer", "layout");
  return { ok: true, message: `Check-in added for ${client.name}.` };
}
