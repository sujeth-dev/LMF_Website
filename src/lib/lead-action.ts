"use server";
import { randomUUID } from "node:crypto";
import { clientHash } from "./client-hash";
import { leadSchema, type LeadField, type LeadState } from "./leads";
import { publicClient } from "./supabase";

export async function submitLead(_: LeadState, form: FormData): Promise<LeadState> {
  const values = Object.fromEntries(
    [...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")),
  );
  // Hidden field that people never see. Bots get a normal-looking answer.
  if (values.company) return { status: "saved" };

  const parsed = leadSchema.safeParse(values);
  const errors: LeadState["errors"] = {};
  for (const issue of parsed.error?.issues ?? []) errors[issue.path[0] as LeadField] ??= issue.message;
  if (values.must_pick === "branch_slug" && !values.branch_slug) errors.branch_slug = "Pick a branch.";
  if (values.must_pick === "interest" && !values.interest) errors.interest = "Pick gym training or online coaching.";
  if (!parsed.success || Object.keys(errors).length) return { status: "invalid", errors, values };

  const db = publicClient();
  if (!db) return { status: "error", values };
  const { request_id, consent, ...lead } = parsed.data;
  const { data, error } = await db.rpc("submit_lead", {
    p_request_id: request_id ?? randomUUID(),
    p_contact_consent: consent === "yes",
    p_client_hash: await clientHash(),
    ...Object.fromEntries(Object.entries(lead).map(([k, v]) => [`p_${k}`, v])),
  });
  if (error) {
    console.error("submit_lead failed", error.code);
    return { status: "error", values };
  }
  return data === "limited" ? { status: "limited", values } : { status: "saved" };
}
