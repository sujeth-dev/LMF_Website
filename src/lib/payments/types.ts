export type PaymentEvent = {
  /** Unique per event; a repeat changes nothing. */
  id: string;
  type: "paid" | "failed" | "pending" | "refunded";
  providerOrderId: string;
  providerPaymentId: string;
  amountInr: number;
};

/** What checkout needs from a payment company. Phase 5 adds Razorpay behind the same shape. */
export interface PaymentProvider {
  id: "dummy" | "razorpay";
  createOrder(order: { id: string; amountInr: number }): Promise<{ providerOrderId: string }>;
  /** Checks the signature and reads the event. Null means: not genuine, ignore it. */
  verifyEvent(rawBody: string, signature: string | null): PaymentEvent | null;
  refund(payment: { providerOrderId: string; providerPaymentId: string; amountInr: number }): Promise<void>;
}
