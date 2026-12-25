import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sessionClient } from "./supabase";

export type Role = "client" | "trainer" | "admin";
export type Viewer = { id: string; name: string; email: string | null; phone: string | null; role: Role };

export const homeFor = (role: Role) => ({ client: "/member", trainer: "/trainer", admin: "/admin" })[role];

/** The signed-in person, checked against Supabase and the users table, or null. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await sessionClient();
  const claims = db && (await db.auth.getClaims()).data?.claims;
  if (!claims) return null;
  const { data, error } = await db.from("users").select("id,name,email,phone,role").eq("auth_user_id", claims.sub).eq("active", true).limit(1).maybeSingle();
  if (error) throw new Error(`Could not read the account: ${error.message}`);
  return data;
});

/** Call in every private page and action, not only in layouts: layouts do not run again on navigation. */
export async function requireRole(role: Role): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?error=no-access");
  if (viewer.role !== role) redirect(homeFor(viewer.role));
  return viewer;
}

export const hasProfile = cache(async () => {
  const db = await sessionClient();
  const { data, error } = await db!.from("client_profiles").select("profile_complete").limit(1).maybeSingle();
  if (error) throw new Error(`Could not read the profile: ${error.message}`);
  return data?.profile_complete === true;
});

/** A client who has finished the first-login profile. */
export async function requireMember(): Promise<Viewer> {
  const viewer = await requireRole("client");
  if (!(await hasProfile())) redirect("/member/setup");
  return viewer;
}

/** After any sign-in: connect the login to its paid order or staff account, then go to the right page. */
export async function finishLogin(): Promise<string> {
  const db = await sessionClient();
  if (!db) return "/login?error=closed";
  const { data, error } = await db.rpc("claim_account");
  if (error) {
    console.error("claim_account failed", error.code);
    await db.auth.signOut({ scope: "local" });
    return "/login?error=try-again";
  }
  if (data.status === "linked") return homeFor(data.role);
  await db.auth.signOut({ scope: "local" });
  return `/login/help?reason=${data.status}`;
}
