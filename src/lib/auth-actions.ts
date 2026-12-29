"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { finishLogin } from "./auth";
import { clientHash } from "./client-hash";
import { phoneLoginOpen } from "./env";
import { normalisePhone } from "./leads";
import { serverClient, sessionClient } from "./supabase";

/** `to` is the email or number the code goes to. */
export type LoginState = { step: "start" | "code"; to?: string; error?: string };

const email = z.email().max(254);

/** Where the link in Supabase's standard email leads. The page asks for a code or the link, whichever the email holds. */
const callbackUrl = async () => new URL("/auth/callback", `https://${(await headers()).get("host")}`).href;

/** Logs in with a 6-digit code sent by email, or by text message once PHONE_LOGIN is on. */
export async function codeLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const typed = String(form.get("to") ?? "").trim();
  if (form.get("intent") === "back") return { step: "start", to: typed };
  const phone = phoneLoginOpen() && !typed.includes("@") ? normalisePhone(typed) : null;
  const to = phone ?? email.safeParse(typed.toLowerCase()).data;
  if (!to) return { step: "start", to: typed, error: phoneLoginOpen() ? "Enter your email address or 10-digit mobile number." : "Enter your email address, like you@example.com." };
  const [db, server] = [await sessionClient(), serverClient()];
  if (!db || !server) return { step: "start", to: typed, error: "Login is not open yet. Please call us." };

  if (form.get("intent") === "verify") {
    const token = String(form.get("code") ?? "").replace(/\D/g, "");
    if (token.length !== 6) return { step: "code", to, error: "Enter all 6 digits." };
    const { data: allowed, error: failed } = await server.rpc("may_try_code", { p_to: to });
    if (failed) return { step: "code", to, error: "Something went wrong. Please try again." };
    if (!allowed) return { step: "code", to, error: "Too many tries. Please wait an hour, or log in with Google." };
    const { error } = await db.auth.verifyOtp(phone ? { phone, token, type: "sms" } : { email: to, token, type: "email" });
    if (error) return { step: "code", to, error: "That code is wrong or has expired. Check it, or send a new one." };
    redirect(await finishLogin());
  }

  // Codes go only to people with an account. The answer is the same either way,
  // so this page does not reveal who is a member.
  const { data: allowed, error } = await server.rpc("may_send_code", { p_to: to, p_client_hash: await clientHash() });
  if (error) return { step: "start", to: typed, error: "Something went wrong. Please try again." };
  if (allowed) {
    const sent = await db.auth.signInWithOtp(phone ? { phone } : { email: to, options: { emailRedirectTo: await callbackUrl() } });
    if (sent.error) console.error("could not send a login code", sent.error.code);
  }
  return { step: "code", to };
}

export async function logOut() {
  await (await sessionClient())?.auth.signOut({ scope: "local" });
  redirect("/login");
}
