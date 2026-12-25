import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { daysBetween, longDate, maskEmail, today } from "../../src/lib/format";
import { dummyProvider } from "../../src/lib/payments/dummy";
import { profileSchema } from "../../src/lib/profile";

const event = { type: "paid" as const, providerOrderId: "o", providerPaymentId: "p", amountInr: 100 };

describe("dummy payments", () => {
  it("accepts its own events and nothing else", async () => {
    const send = vi.fn(async (body: string, signature: string) => ({ body, signature }));
    const provider = dummyProvider("s", send);
    await provider.sendEvent(event);
    const [body, signature] = send.mock.calls[0];
    expect(provider.verifyEvent(body, signature)).toMatchObject(event);
    expect(provider.verifyEvent(body.replace("100", "1"), signature)).toBeNull();
    expect(provider.verifyEvent(body, null)).toBeNull();
    expect(provider.verifyEvent(body, "é".repeat(32))).toBeNull();
    expect(dummyProvider("other", send).verifyEvent(body, signature)).toBeNull();
  });
  it("ignores signed text that is not an event", () => {
    const sign = (b: string) => createHmac("sha256", "dummy-payments:s").update(b).digest("hex");
    for (const body of ["", "null", "{}", JSON.stringify({ id: "1", ...event, amountInr: -5 })])
      expect(dummyProvider("s", async () => {}).verifyEvent(body, sign(body))).toBeNull();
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
