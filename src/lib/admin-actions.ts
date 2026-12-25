"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import type { ActionState } from "./action-state";
import { getTrainers, type LeadStatus } from "./admin";
import { requireRole } from "./auth";
import { readForm } from "./check-in";
import { whatsappUrl } from "./format";
import { leadSchema } from "./leads";
import { paymentProvider } from "./payments";
import { getClient, portalDb } from "./portal";
import { onlinePrograms } from "../content/programs";

const no = (message: string): ActionState => ({ ok: false, message });
const failed = "We could not save this. Please try again.";
/** Words the database answers with, in plain English. */
const answers: Record<string, string> = {
  full: "This trainer is full. Raise their limit first, or choose someone else.",
  trainer: "This trainer is not active.",
  no_plan: "This client has no running plan.",
  already: "This plan is already paused.",
  not_paused: "This plan is not paused.",
  days: "Enter 1 to 90 days.",
  done: "This was already dealt with. Reload the page.",
  missing: "This person was not found.",
  exists: "Someone on the team already uses this email or phone.",
  multiple: "This email and phone belong to two different clients. Check them first.",
  not_refunded: "The payment company has not confirmed the refund yet. Try again in a minute.",
};

const done = (message: string, extra: object = {}): ActionState => {
  revalidatePath("/admin", "layout");
  return { ok: true, message, ...extra };
};
async function call(fn: string, args: object, message: string): Promise<ActionState> {
  await requireRole("admin");
  const { data, error } = await (await portalDb()).rpc(fn, args);
  if (error) console.error(fn, "failed", error.code);
  return error ? no(failed) : data === "ok" ? done(message) : no(answers[data] ?? failed);
}
const days = (form: FormData) => {
  const n = Number(form.get("days"));
  return Number.isInteger(n) ? n : null;
};
const person = z.object({ name: leadSchema.shape.name, email: z.email("Enter an email address.").max(254).transform((v) => v.toLowerCase()), phone: leadSchema.shape.phone });

// Clients ------------------------------------------------------------------------
export const assignTrainer = async (client: string, _: ActionState, form: FormData) =>
  call("admin_assign_trainer", { p_client: client, p_trainer: String(form.get("trainer") ?? "") || null }, "Trainer saved.");
export const pausePlan = async (client: string, _: ActionState, form: FormData) => call("admin_pause", { p_client: client, p_days: days(form) }, "Plan paused. The end date moved by the same number of days.");
export const resumePlan = async (client: string) => call("admin_resume", { p_client: client }, "Plan running again. The unused pause days were taken back.");
export const extendPlan = async (client: string, _: ActionState, form: FormData) => call("admin_extend", { p_client: client, p_days: days(form) }, "Plan extended.");
export const endPlan = async (client: string) => call("admin_end_plan", { p_client: client }, "Plan ended today.");
export const setActive = async (user: string, active: boolean) => call("admin_set_active", { p_user: user, p_active: active }, active ? "Account active again." : "Deactivated.");

export async function addClient(_: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = person.safeParse(readForm(form, "name", "email", "phone"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const db = await portalDb();
  for (const key of ["email", "phone"] as const) {
    const { data } = await db.from("users").select("id").eq("role", "client").eq(key, parsed.data[key]).limit(1);
    if (data?.length) return no(`A client with this ${key} is already here.`);
  }
  const { error } = await db.from("users").insert({ ...parsed.data, role: "client" });
  return error ? no(failed) : done("Client added. Send them a payment link to start their plan.");
}

/** A link to LMF's own order summary, where the client accepts the waiver before paying. */
export async function sendLink(_: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const { client: clientId, plan: planId } = readForm(form, "client", "plan");
  const db = await portalDb();
  const [client, { data: plan }] = await Promise.all([getClient(clientId), db.from("plans").select("slug,name,active,price_inr").eq("id", planId).eq("type", "online").limit(1).maybeSingle()]);
  if (!client || client.status === "inactive") return no("Choose an active client.");
  if (!plan?.active || !plan.price_inr) return no("This plan is not on sale. Switch it on first.");
  const { data, error } = await db.from("payment_links").insert({ client_id: clientId, plan_id: planId }).select("id");
  if (error || !data?.[0]) return no(failed);
  const h = await headers();
  const link = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}/checkout/${plan.slug}?link=${data[0].id}`;
  const share = whatsappUrl(client.phone ?? undefined, `Hi ${client.name.split(" ")[0]}, here is your LMF link for ${plan.name}: ${link}`) ?? undefined;
  return done("Link ready. It works for 14 days.", { link, share });
}

// Leads --------------------------------------------------------------------------
export async function moveLead(id: string, status: LeadStatus): Promise<ActionState> {
  await requireRole("admin");
  if (!["new", "contacted", "trial", "lapsed"].includes(status)) return no(failed);
  const { data, error } = await (await portalDb()).from("leads").update({ status, updated_at: new Date().toISOString() }).eq("id", id).neq("status", "joined").select("id");
  return error || !data?.length ? no(failed) : done("Lead moved.");
}
export async function saveLeadNote(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const notes = String(form.get("notes") ?? "").trim().slice(0, 1000);
  const { data, error } = await (await portalDb()).from("leads").update({ notes: notes || null, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  return error || !data?.length ? no(failed) : done("Note saved.");
}
export async function convertLead(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const parsed = person.safeParse(readForm(form, "name", "email", "phone"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  return call("admin_convert_lead", { p_lead: id, p_name: parsed.data.name, p_email: parsed.data.email, p_phone: parsed.data.phone }, "Now a client. Send them a payment link to start their plan.");
}

// Trainers -----------------------------------------------------------------------
export async function addTrainer(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = person.safeParse(readForm(form, "name", "email", "phone"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const capacity = Number(form.get("capacity"));
  const title = String(form.get("title") ?? "").trim();
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > 500) return no("Enter a client limit from 0 to 500.");
  if (!title || title.length > 80) return no("Enter a short title, for example Strength coach.");
  return call("admin_add_trainer", { p_name: parsed.data.name, p_email: parsed.data.email, p_phone: parsed.data.phone, p_title: title, p_capacity: capacity }, "Trainer added. They can log in with this email or phone.");
}
export async function setCapacity(trainer: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const capacity = Number(form.get("capacity"));
  if (form.get("capacity") === "" || !Number.isInteger(capacity) || capacity < 0 || capacity > 500) return no("Enter a limit from 0 to 500.");
  const { data, error } = await (await portalDb()).from("trainer_settings").update({ capacity }).eq("trainer_id", trainer).select("trainer_id");
  return error || !data?.length ? no(failed) : done("Limit saved.");
}

// Plans and codes ----------------------------------------------------------------
const planSchema = z.object({
  price: z.coerce.number({ error: "Enter a price in whole rupees." }).int("Enter a price in whole rupees.").min(1, "Enter a price in whole rupees.").max(1_000_000, "This price looks too high."),
  inclusions: z.string().transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean)).refine((l) => l.length > 0 && l.length <= 12 && l.every((x) => x.length <= 120), "Write one inclusion per line, up to 12 short lines."),
});
export async function savePlanDetails(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = planSchema.safeParse(readForm(form, "price", "inclusions"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const { data, error } = await (await portalDb()).from("plans")
    .update({ price_inr: parsed.data.price, inclusions: parsed.data.inclusions, is_placeholder: form.get("confirmed") !== "yes", updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data?.length) return no(failed);
  revalidatePath("/", "layout");
  return done("Plan saved.");
}
export async function addPlan(_: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const program = onlinePrograms.find((p) => p.slug === form.get("program"));
  const length = Number(form.get("months"));
  if (!program || !Number.isInteger(length) || length < 1 || length > 24) return no("Choose a program and a length from 1 to 24 months.");
  const parsed = planSchema.safeParse(readForm(form, "price", "inclusions"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const { error } = await (await portalDb()).from("plans").insert({
    slug: `${program.slug}-${length}-month`, type: "online", program_slug: program.slug, name: `${program.name}, ${length} month${length === 1 ? "" : "s"}`,
    duration_months: length, price_inr: parsed.data.price, inclusions: parsed.data.inclusions, sort: 100 + length, is_placeholder: form.get("confirmed") !== "yes",
  });
  if (error?.code === "23505") return no("This program already has a plan of that length. Edit it instead.");
  if (error) return no(failed);
  revalidatePath("/", "layout");
  return done("Plan added.");
}
export async function switchPlan(id: string, active: boolean): Promise<ActionState> {
  await requireRole("admin");
  const { data, error } = await (await portalDb()).from("plans").update({ active, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data?.length) return no(failed);
  revalidatePath("/", "layout");
  return done(active ? "Plan is on sale." : "Plan is off the website. Current clients keep it.");
}
const codeSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Use 3 to 30 letters, numbers or dashes."),
  kind: z.enum(["percent", "rupees"]),
  amount: z.coerce.number({ error: "Enter the discount." }).int("Use a whole number.").min(1, "Enter the discount.").max(1_000_000),
  limit: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1, "The limit must be 1 or more.")]),
  until: z.union([z.literal("").transform(() => null), z.iso.date("Choose a date.")]),
}).refine((c) => c.kind === "rupees" || c.amount <= 100, "A percentage can be up to 100.");
export async function addCode(_: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const parsed = codeSchema.safeParse(readForm(form, "code", "kind", "amount", "limit", "until"));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const c = parsed.data;
  const { error } = await (await portalDb()).from("discount_codes").insert({
    code: c.code, percent_off: c.kind === "percent" ? c.amount : null, amount_off_inr: c.kind === "rupees" ? c.amount : null, usage_limit: c.limit, valid_to: c.until,
  });
  return error ? no(error.code === "23505" ? "This code already exists." : failed) : done("Code added.");
}
export async function switchCode(id: string, active: boolean): Promise<ActionState> {
  await requireRole("admin");
  const { data, error } = await (await portalDb()).from("discount_codes").update({ active }).eq("id", id).select("id");
  return error || !data?.length ? no(failed) : done(active ? "Code is on." : "Code is off.");
}

// Payments and requests ------------------------------------------------------------
const refundSent = "Refund sent. The payment shows as refunded once the payment company confirms it.";
/** Asks the payment company for a full refund. Null: refunded. Otherwise what to tell the admin. */
async function refund(paymentId: string): Promise<ActionState> {
  const db = await portalDb();
  const { data: p } = await db.from("payments").select("order_id,status,provider,provider_payment_id,amount_inr").eq("id", paymentId).limit(1).maybeSingle();
  if (!p) return no("This payment was not found.");
  if (p.status === "refunded") return null;
  if (p.status !== "paid") return no("Only a paid payment can be refunded.");
  const { data: o } = await db.from("checkout_orders").select("provider_order_id").eq("id", p.order_id).limit(1).maybeSingle();
  const provider = paymentProvider(p.provider);
  if (!provider || !o?.provider_order_id) return no("Refunds for this payment are not available here.");
  try {
    const result = await provider.refund({ providerOrderId: o.provider_order_id, providerPaymentId: p.provider_payment_id, amountInr: p.amount_inr });
    return result === "done" ? null : done(refundSent);
  } catch (e) {
    console.error("refund failed", randomUUID(), e);
    return no("The payment company did not accept the refund. Nothing changed.");
  }
}
export async function refundPayment(id: string): Promise<ActionState> {
  await requireRole("admin");
  const waiting = await refund(id);
  if (waiting) return waiting;
  // A waiting request for the same payment is settled with it.
  const db = await portalDb();
  const { data } = await db.from("pending_actions").select("id").eq("payment_id", id).eq("status", "pending").limit(1).maybeSingle();
  if (data) await db.rpc("admin_decide", { p_id: data.id, p_approve: true });
  return done("Refund recorded. The plan keeps running until you end it.");
}
export async function decide(id: string, approve: boolean, _: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("admin");
  const { data: a } = await (await portalDb()).from("pending_actions").select("type,payment_id").eq("id", id).eq("status", "pending").limit(1).maybeSingle();
  if (!a) return no(answers.done);
  if (approve && a.type === "refund") {
    const waiting = await refund(a.payment_id!);
    if (waiting) return waiting;
  }
  const trainer = String(form.get("trainer") ?? "") || null;
  if (trainer && !(await getTrainers()).some((t) => t.id === trainer)) return no(answers.trainer);
  const said: Record<string, string> = {
    signup: "Sign-up approved.", pause: "Plan paused.", refund: "Refund recorded. The plan keeps running until you end it.", plan_change: "Approved. The client now sees a payment button for the new plan.",
  };
  return call("admin_decide", { p_id: id, p_approve: approve, p_trainer: trainer }, approve ? said[a.type] : "Request rejected.");
}
