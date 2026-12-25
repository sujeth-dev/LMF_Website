"use server";
import { redirect } from "next/navigation";
import { requireRole } from "./auth";
import { healthConsent, profileSchema, type ProfileField, type ProfileState } from "./profile";
import { sessionClient } from "./supabase";

export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  await requireRole("client");
  const values = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    const errors: ProfileState["errors"] = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as ProfileField] ??= issue.message;
    return { errors, values };
  }
  const { health_consent, ...answers } = parsed.data;
  const { error } = await (await sessionClient())!.rpc("save_client_profile", {
    ...Object.fromEntries(Object.entries(answers).map(([k, v]) => [`p_${k}`, v])),
    p_health_consent: health_consent === "yes",
    p_health_consent_version: healthConsent.version,
  });
  if (error) {
    console.error("save_client_profile failed", error.code);
    return { values, message: "We could not save this. Please try again." };
  }
  redirect(form.get("from") === "profile" ? "/member/profile?saved=1" : "/member");
}
