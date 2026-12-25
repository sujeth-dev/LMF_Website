import "server-only";
import { cache } from "react";
import { getLegalText, getPlans } from "./data";
import { activeProvider } from "./payments";
import { serverClient } from "./supabase";

/** Everything an online sale needs, or null while online payment is closed. */
export const getCheckout = cache(async () => {
  const provider = activeProvider();
  const db = serverClient();
  if (!provider || !db) return null;
  const [waiver, terms] = await Promise.all([getLegalText("waiver"), getLegalText("terms")]);
  return waiver?.consent_label && terms ? { provider, db, waiver, terms } : null;
});

export const getSellablePlan = async (slug: string) =>
  (await getPlans()).find((p) => p.slug === slug && p.type === "online" && p.price_inr) ?? null;

export type Order = {
  id: string;
  status: "created" | "pending" | "failed" | "paid";
  plan_id: string;
  user_id: string | null;
  email: string;
  phone: string;
  amount_inr: number;
  provider: "dummy" | "razorpay";
  provider_order_id: string | null;
};

/** Order ids are long random values known only to the buyer. */
export async function getOrder(id: string): Promise<Order | null> {
  const db = serverClient();
  if (!db || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data, error } = await db
    .from("checkout_orders")
    .select("id,status,plan_id,user_id,email,phone,amount_inr,provider,provider_order_id")
    .eq("id", id)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not read the order: ${error.message}`);
  return data;
}
