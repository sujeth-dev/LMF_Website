import { createHmac, timingSafeEqual } from "node:crypto";

export const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

/** Compares without telling an attacker how much of it was right. */
export function sameText(expected: string, given: string | null | undefined) {
  const a = Buffer.from(expected);
  const b = Buffer.from(given ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
}
