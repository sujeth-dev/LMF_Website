import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const auth = { persistSession: false, autoRefreshToken: false };

/** Visitor-level client. Null until the environment is configured. */
export function publicClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key, { auth }) : null;
}

/** Full-access client for checkout and payments. Never pass its results to the browser unfiltered. */
export function serverClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? createClient(url, key, { auth }) : null;
}

/** The browser never talks to Supabase itself, so scripts cannot read the session. */
export const sessionCookie = { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } as const;

/** Acts as the signed-in person; the database decides what they may see. New for every request. */
export async function sessionClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Pages cannot set cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
