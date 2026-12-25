"use server";
import { redirect } from "next/navigation";
import { finishLogin } from "./auth";
import { clientHash } from "./client-hash";
import { normalisePhone } from "./leads";
import { serverClient, sessionClient } from "./supabase";

export type LoginState = { step: "phone" | "code"; phone?: string; error?: string };

export async function phoneLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const typed = String(form.get("phone") ?? "");
  if (form.get("intent") === "back") return { step: "phone", phone: typed };
  const phone = normalisePhone(typed);
  if (!phone) return { step: "phone", phone: typed, error: "Enter a 10-digit mobile number, or include the country code." };
  const [db, server] = [await sessionClient(), serverClient()];
  if (!db || !server) return { step: "phone", phone: typed, error: "Login is not open yet. Please call us." };

  if (form.get("intent") === "verify") {
    const token = String(form.get("code") ?? "").replace(/\D/g, "");
    if (token.length !== 6) return { step: "code", phone, error: "Enter all 6 digits." };
    const { error } = await db.auth.verifyOtp({ phone, token, type: "sms" });
    if (error) return { step: "code", phone, error: "That code is wrong or has expired. Check it, or send a new one." };
    redirect(await finishLogin());
  }

  // Codes go only to numbers with an account. The answer is the same either way,
  // so this page does not reveal who is a member.
  const { data: allowed, error } = await server.rpc("may_send_code", { p_phone: phone, p_client_hash: await clientHash() });
  if (error) return { step: "phone", phone: typed, error: "Something went wrong. Please try again." };
  if (allowed) {
    const sent = await db.auth.signInWithOtp({ phone });
    if (sent.error) console.error("could not send a login code", sent.error.code);
  }
  return { step: "code", phone };
}

export async function logOut() {
  await (await sessionClient())?.auth.signOut({ scope: "local" });
  redirect("/login");
}
