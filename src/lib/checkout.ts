import "server-only";
import { cache } from "react";
import { getLegalText, getPlans } from "./data";
import { activeProvider } from "./payments";
import type { ProviderId } from "./payments/types";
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

/** A payment link an admin sent: whose it is, or null when it is unknown, for another plan or too old. */
export async function getLink(id: string | undefined, planId: string): Promise<{ id: string; client_id: string } | null> {
  const db = serverClient();
  if (!db || !id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await db.from("payment_links").select("id,client_id,plan_id,expires_at").eq("id", id).limit(1).maybeSingle();
  return data && data.plan_id === planId && Date.parse(data.expires_at) > Date.now() ? data : null;
}

export type Order = {
  id: string;
  status: "created" | "pending" | "failed" | "paid";
  plan_id: string;
  user_id: string | null;
  email: string;
  phone: string;
  amount_inr: number;
  provider: ProviderId;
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

/** The login that opens a paid order: the client's own details, which can differ from what was typed at checkout. */
export async function orderLogin(order: Order): Promise<{ email: string; phone: string }> {
  const { data } = order.user_id ? await serverClient()!.from("users").select("email,phone").eq("id", order.user_id).limit(1).maybeSingle() : { data: null };
  return { email: data?.email ?? order.email, phone: data?.phone ?? order.phone };
}
