import { z } from "zod";
import { hmac, sameText } from "./signature";
import type { PaymentEvent, PaymentProvider } from "./types";

export type RazorpayKeys = { id: string; secret: string; webhookSecret?: string };

const paymentSchema = z.object({
  id: z.string().regex(/^pay_\w+$/),
  order_id: z.string().nullish(),
  amount: z.int().positive(), // paise
  currency: z.string(),
  status: z.string(),
  captured: z.boolean().nullish(),
  refund_status: z.string().nullish(),
});
const webhookSchema = z.object({ event: z.string(), payload: z.object({ payment: z.object({ entity: paymentSchema }).optional() }) });

/** Named by what happened to which payment, so a repeat or a replay under another id changes nothing. */
function toEvent(type: PaymentEvent["type"], p: z.infer<typeof paymentSchema>): PaymentEvent | null {
  if (!p.order_id || p.currency !== "INR" || p.amount % 100) return null;
  return { id: `${type}:${p.id}`, type, providerOrderId: p.order_id, providerPaymentId: p.id, amountInr: p.amount / 100 };
}

export function razorpayProvider(keys: RazorpayKeys, apply: (event: PaymentEvent) => Promise<unknown>, api = "https://api.razorpay.com") {
  async function call(path: string, body?: object): Promise<unknown> {
    const res = await fetch(`${api}/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Basic ${Buffer.from(`${keys.id}:${keys.secret}`).toString("base64")}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Razorpay answered ${res.status}`);
    return res.json();
  }

  return {
    id: keys.id.startsWith("rzp_live_") ? "razorpay" : "razorpay_test",
    keyId: keys.id,
    async createOrder({ id, amountInr }) {
      const order = await call("/orders", {
        amount: amountInr * 100, currency: "INR", receipt: id,
        // Without capture, Razorpay gives the money back after a few days.
        payment: { capture: "automatic", capture_options: { automatic_expiry_period: 30, manual_expiry_period: 7200, refund_speed: "normal" } },
      });
      return { providerOrderId: z.object({ id: z.string().regex(/^order_\w+$/) }).parse(order).id };
    },
    verifyEvent(rawBody, headers) {
      if (!keys.webhookSecret || !sameText(hmac(keys.webhookSecret, rawBody), headers.get("x-razorpay-signature"))) return null;
      let parsed;
      try { parsed = webhookSchema.safeParse(JSON.parse(rawBody)); } catch { return "skip"; }
      const payment = parsed.data?.payload.payment?.entity;
      if (!payment) return "skip";
      switch (parsed.data!.event) {
        case "payment.captured": return toEvent("paid", payment) ?? "skip";
        case "payment.failed": return toEvent("failed", payment) ?? "skip";
        case "refund.processed":
          // Never captured: Razorpay returned money that LMF never had.
          if (payment.captured === false) return "skip";
          if (payment.refund_status !== "full") {
            console.error("partial refund needs a look", payment.id);
            return "skip";
          }
          return toEvent("refunded", payment) ?? "skip";
      }
      return "skip";
    },
    async refund(payment) {
      const { status } = z.object({ status: z.string() }).parse(await call(`/payments/${payment.providerPaymentId}/refund`, { amount: payment.amountInr * 100 }));
      if (status === "failed") throw new Error("Razorpay could not refund");
      if (status !== "processed") return "started";
      await apply({ id: `refunded:${payment.providerPaymentId}`, type: "refunded", ...payment });
      return "done";
    },
    /** The signature the payment window gives the buyer's browser. */
    verifyReturn: (providerOrderId: string, paymentId: string, signature: string) => sameText(hmac(keys.secret, `${providerOrderId}|${paymentId}`), signature),
    /** What Razorpay says about a payment now. Null unless the money is captured. */
    async fetchPayment(paymentId: string): Promise<PaymentEvent | null> {
      const payment = paymentSchema.parse(await call(`/payments/${encodeURIComponent(paymentId)}`));
      return payment.status === "captured" ? toEvent("paid", payment) : null;
    },
  } satisfies PaymentProvider & Record<string, unknown>;
}
