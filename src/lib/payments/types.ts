export type PaymentEvent = {
  /** Unique per event; a repeat changes nothing. */
  id: string;
  type: "paid" | "failed" | "pending" | "refunded";
  providerOrderId: string;
  providerPaymentId: string;
  amountInr: number;
};

/** Real money is only ever "razorpay". The other two are tests and cannot run in production. */
export type ProviderId = "dummy" | "razorpay_test" | "razorpay";

/** What checkout needs from a payment company. */
export interface PaymentProvider {
  id: ProviderId;
  createOrder(order: { id: string; amountInr: number }): Promise<{ providerOrderId: string }>;
  /** Checks the signature and reads the event. Null: not genuine. "skip": genuine, but nothing to do. */
  verifyEvent(rawBody: string, headers: Headers): PaymentEvent | "skip" | null;
  /** Full refund. "started" means the payment changes later, when the company confirms it. */
  refund(payment: { providerOrderId: string; providerPaymentId: string; amountInr: number }): Promise<"done" | "started">;
}
