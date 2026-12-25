import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";

/** Address turned into a one-way code, so the raw address is never stored. */
export async function clientHash() {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const secret = process.env.LEAD_HASH_SECRET ?? process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
  return createHmac("sha256", secret).update(ip).digest("hex");
}
