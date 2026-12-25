import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Visitor-level client. Null until the environment is configured. */
export function publicClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
