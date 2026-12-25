import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hmac, sameText } from "./signature";
import type { PaymentEvent, PaymentProvider } from "./types";

const eventSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(["paid", "failed", "pending", "refunded"]),
  providerOrderId: z.string().min(1).max(100),
  providerPaymentId: z.string().min(1).max(100),
  amountInr: z.int().positive(),
});

/**
 * Pretend payments for previews and tests. No money moves. Its events are signed
 * and go through the same handler a real provider's events do.
 */
export function dummyProvider(secret: string, send: (body: string, signature: string) => Promise<unknown>): PaymentProvider & {
  sendEvent(event: Omit<PaymentEvent, "id">): Promise<void>;
} {
  const sign = (body: string) => hmac(`dummy-payments:${secret}`, body);
  const sendEvent = async (event: Omit<PaymentEvent, "id">) => {
    const body = JSON.stringify({ id: `dummy_evt_${randomUUID()}`, ...event });
    await send(body, sign(body));
  };
  return {
    id: "dummy",
    createOrder: async ({ id }) => ({ providerOrderId: `dummy_order_${id}` }),
    verifyEvent(rawBody, headers) {
      if (!sameText(sign(rawBody), headers.get("x-signature"))) return null;
      try {
        return eventSchema.parse(JSON.parse(rawBody));
      } catch {
        return null;
      }
    },
    refund: async (payment) => {
      await sendEvent({ type: "refunded", ...payment });
      return "done";
    },
    sendEvent,
  };
}
