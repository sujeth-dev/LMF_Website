import "server-only";
import { isProduction } from "../env";
import { serverClient } from "../supabase";
import { dummyProvider } from "./dummy";
import { razorpayProvider } from "./razorpay";
import type { PaymentEvent, PaymentProvider, ProviderId } from "./types";

/** Pretend payments. Null in production, always; the database has its own switch as well. */
export function testPayments() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (isProduction() || !secret) return null;
  return dummyProvider(secret, (body, signature) => handlePaymentEvent("dummy", body, new Headers({ "x-signature": signature })));
}

/** Razorpay: live keys in production only, test keys everywhere else only. */
export function razorpayPayments() {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: webhookSecret, RAZORPAY_API_URL } = process.env;
  if (!id || !secret) return null;
  if (!id.startsWith(isProduction() ? "rzp_live_" : "rzp_test_") || (isProduction() && !webhookSecret)) {
    console.error("Razorpay is off: wrong kind of key for this site, or no webhook secret");
    return null;
  }
  const provider = razorpayProvider({ id, secret, webhookSecret }, (event) => applyPaymentEvent(provider.id, event), isProduction() ? undefined : RAZORPAY_API_URL || undefined);
  return provider;
}

/** The provider new orders use, or null while online payment is closed. */
export const activeProvider = (): PaymentProvider | null => razorpayPayments() ?? testPayments();

/** The provider an existing payment belongs to. */
export const paymentProvider = (id: string): PaymentProvider | null => [testPayments(), razorpayPayments()].find((p) => p?.id === id) ?? null;

/** One path for every payment result. Returns the HTTP status to answer with. */
export async function applyPaymentEvent(provider: ProviderId, event: PaymentEvent): Promise<number> {
  const { data, error } = await serverClient()!.rpc("apply_payment_event", {
    p_provider: provider,
    p_event_id: event.id,
    p_type: event.type,
    p_provider_order_id: event.providerOrderId,
    p_provider_payment_id: event.providerPaymentId,
    p_amount_inr: event.amountInr,
  });
  if (error) {
    console.error("payment event failed", event.id, error.code);
    // Razorpay also reports sales made outside this website. Refusing those would make it switch the webhook off.
    if (error.code === "P0002") return provider === "dummy" ? 404 : 200;
    // A 5xx makes the provider send the event again.
    return 500;
  }
  if (data === "amount_mismatch" || data === "already_paid") console.error("payment needs a look", event.id, data);
  return 200;
}

export async function handlePaymentEvent(providerId: string, rawBody: string, headers: Headers): Promise<number> {
  const provider = paymentProvider(providerId);
  if (!provider || !serverClient()) return 404;
  const event = provider.verifyEvent(rawBody, headers);
  if (!event) return 401;
  return event === "skip" ? 200 : applyPaymentEvent(provider.id, event);
}
