import "server-only";
import { isProduction } from "../env";
import { serverClient } from "../supabase";
import { dummyProvider } from "./dummy";
import type { PaymentProvider } from "./types";

/** Test payments. Null in production, always; the database has its own switch as well. */
export function testPayments() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (isProduction() || !secret) return null;
  return dummyProvider(secret, (body, signature) => handlePaymentEvent("dummy", body, signature));
}

/** The provider new orders use, or null while online payment is closed. */
export const activeProvider = (): PaymentProvider | null => testPayments();

/** The provider an existing payment belongs to. */
export const paymentProvider = (id: string): PaymentProvider | null => (id === "dummy" ? testPayments() : null);

/** One path for every payment result. Returns the HTTP status to answer with. */
export async function handlePaymentEvent(providerId: string, rawBody: string, signature: string | null): Promise<number> {
  const provider = paymentProvider(providerId);
  const db = serverClient();
  if (!provider || !db) return 404;
  const event = provider.verifyEvent(rawBody, signature);
  if (!event) return 401;
  const { data, error } = await db.rpc("apply_payment_event", {
    p_provider: provider.id,
    p_event_id: event.id,
    p_type: event.type,
    p_provider_order_id: event.providerOrderId,
    p_provider_payment_id: event.providerPaymentId,
    p_amount_inr: event.amountInr,
  });
  if (error) {
    console.error("payment event failed", event.id, error.code);
    // A 5xx makes a real provider send the event again.
    return error.code === "P0002" ? 404 : 500;
  }
  if (data === "amount_mismatch" || data === "already_paid") console.error("payment needs a look", event.id, data);
  return 200;
}
