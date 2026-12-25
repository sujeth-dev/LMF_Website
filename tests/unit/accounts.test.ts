import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { daysBetween, longDate, maskEmail, today } from "../../src/lib/format";
import { dummyProvider } from "../../src/lib/payments/dummy";
import { razorpayProvider } from "../../src/lib/payments/razorpay";
import { profileSchema } from "../../src/lib/profile";

vi.mock("server-only", () => ({}));
const signed = (v: string) => new Headers({ "x-signature": v });
const event = { type: "paid" as const, providerOrderId: "o", providerPaymentId: "p", amountInr: 100 };

describe("dummy payments", () => {
  it("accepts its own events and nothing else", async () => {
    const send = vi.fn(async (body: string, signature: string) => ({ body, signature }));
    const provider = dummyProvider("s", send);
    await provider.sendEvent(event);
    const [body, signature] = send.mock.calls[0];
    expect(provider.verifyEvent(body, signed(signature))).toMatchObject(event);
    expect(provider.verifyEvent(body.replace("100", "1"), signed(signature))).toBeNull();
    expect(provider.verifyEvent(body, new Headers())).toBeNull();
    expect(provider.verifyEvent(body, signed("é".repeat(32)))).toBeNull();
    expect(dummyProvider("other", send).verifyEvent(body, signed(signature))).toBeNull();
  });
  it("ignores signed text that is not an event", () => {
    const sign = (b: string) => createHmac("sha256", "dummy-payments:s").update(b).digest("hex");
    for (const body of ["", "null", "{}", JSON.stringify({ id: "1", ...event, amountInr: -5 })])
      expect(dummyProvider("s", async () => {}).verifyEvent(body, signed(sign(body)))).toBeNull();
  });
});

describe("dates and masks", () => {
  it("uses the day in India", () => {
    expect(today(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
    expect(today(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
    expect(longDate("2027-01-01")).toBe("1 Jan 2027");
    expect(longDate("2026-12-31T18:30:00Z")).toBe("1 Jan 2027");
    expect(daysBetween("2027-02-27", "2027-03-01")).toBe(2);
  });
  it("hides most of an email", () => expect(maskEmail("someone@example.com")).toBe("s•••@example.com"));
});

describe("first-login profile", () => {
  const good = {
    age: "30", gender: "male", height_cm: "175.5", weight_kg: "72", goal: "Lose fat", experience: "new", injuries: "None",
    training_place: "gym", equipment: "Full gym", preferred_time: "evening", health_consent: "yes",
  };
  it("accepts complete answers", () => expect(profileSchema.parse(good)).toMatchObject({ age: 30, height_cm: 175.5 }));
  it("needs every answer", () => {
    for (const key of Object.keys(good)) expect(profileSchema.safeParse({ ...good, [key]: "" }).success, key).toBe(false);
  });
  it("refuses under 18 and impossible values", () => {
    for (const bad of [{ age: "17" }, { age: "30.5" }, { height_cm: "5.8" }, { weight_kg: "9999" }, { gender: "x" }, { health_consent: "no" }])
      expect(profileSchema.safeParse({ ...good, ...bad }).success).toBe(false);
  });
});

describe("Razorpay", () => {
  const apply = vi.fn(async () => 200);
  const rp = razorpayProvider({ id: "rzp_test_a", secret: "s", webhookSecret: "w" }, apply);
  const hook = (event: string, payment: object, secret = "w") => {
    const body = JSON.stringify({ event, payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 333300, currency: "INR", status: "captured", captured: true, ...payment } } } });
    return rp.verifyEvent(body, new Headers({ "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") }));
  };
  it("reads genuine reports, in rupees, named by payment", () => {
    expect(hook("payment.captured", {})).toEqual({ id: "paid:pay_1", type: "paid", providerOrderId: "order_1", providerPaymentId: "pay_1", amountInr: 3333 });
    expect(hook("payment.failed", { status: "failed", captured: false })).toMatchObject({ id: "failed:pay_1", type: "failed" });
    expect(hook("refund.processed", { refund_status: "full" })).toMatchObject({ id: "refunded:pay_1", type: "refunded" });
  });
  it("refuses forged ones and skips what LMF does not need", () => {
    expect(hook("payment.captured", {}, "guess")).toBeNull();
    expect(rp.verifyEvent("{}", new Headers())).toBeNull();
    expect(razorpayProvider({ id: "rzp_test_a", secret: "s" }, apply).verifyEvent("{}", new Headers({ "x-razorpay-signature": createHmac("sha256", "").update("{}").digest("hex") }))).toBeNull();
    for (const [event, payment] of [["order.paid", {}], ["payment.captured", { order_id: null }], ["payment.captured", { currency: "USD" }], ["refund.processed", { refund_status: "partial" }], ["refund.processed", { captured: false, refund_status: "full" }]] as const)
      expect(hook(event, payment)).toBe("skip");
  });
  it("checks the signature on return, and only live keys are real money", () => {
    const good = createHmac("sha256", "s").update("order_1|pay_1").digest("hex");
    expect(rp.verifyReturn("order_1", "pay_1", good)).toBe(true);
    expect(rp.verifyReturn("order_2", "pay_1", good)).toBe(false);
    expect([rp.id, razorpayProvider({ id: "rzp_live_a", secret: "s" }, apply).id]).toEqual(["razorpay_test", "razorpay"]);
  });
  it("runs live keys in production only and test keys elsewhere only", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { razorpayPayments } = await import("../../src/lib/payments");
    const on = (vercel: string, key: string, hookSecret = "w") => {
      vi.stubEnv("VERCEL_ENV", vercel); vi.stubEnv("RAZORPAY_KEY_ID", key); vi.stubEnv("RAZORPAY_KEY_SECRET", "s"); vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", hookSecret);
      return razorpayPayments()?.id;
    };
    expect([on("production", "rzp_live_a"), on("production", "rzp_test_a"), on("production", "rzp_live_a", ""), on("preview", "rzp_live_a"), on("preview", "rzp_test_a")]).toEqual(["razorpay", undefined, undefined, undefined, "razorpay_test"]);
    vi.unstubAllEnvs();
  });
});
