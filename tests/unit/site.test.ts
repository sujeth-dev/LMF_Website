import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSeed } from "../../scripts/build-seed";
import { legalTexts } from "../../src/lib/data/placeholder";
import { showPlaceholders, siteMode } from "../../src/lib/env";
import { clock, displayPhone, isOpen, whatsappUrl } from "../../src/lib/format";
import { leadSchema, normalisePhone } from "../../src/lib/leads";

const lead = { source: "form", name: "Test Person", phone: "98765 43210", consent: "yes" };

describe("enquiry checks", () => {
  it.each([
    ["98765 43210", "+919876543210"],
    ["098765-43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["+44 7911 123456", "+447911123456"],
    ["12345", null],
    ["+91 12345 67890", null],
    ["not a number", null],
  ])("phone %s becomes %s", (raw, out) => expect(normalisePhone(raw)).toBe(out));

  it("accepts a good enquiry and drops blank fields", () => {
    const r = leadSchema.parse({ ...lead, email: "", message: " " });
    expect(r).toMatchObject({ phone: "+919876543210", email: undefined, message: undefined });
  });
  it.each([
    ["no consent", { consent: undefined }, "consent"],
    ["no name", { name: " " }, "name"],
    ["bad email", { email: "x@" }, "email"],
    ["long message", { message: "x".repeat(1001) }, "message"],
    ["unknown program", { program_slug: "made-up" }, "program_slug"],
    ["unknown source", { source: "lapsed" }, "source"],
  ])("rejects %s", (_, change, field) => {
    const r = leadSchema.safeParse({ ...lead, ...change });
    expect(r.error?.issues.map((i) => i.path[0])).toEqual([field]);
  });
});

describe("site mode", () => {
  it("keeps production on the landing page until told otherwise", () => {
    expect(siteMode({ VERCEL_ENV: "production" })).toBe("coming-soon");
    expect(siteMode({ VERCEL_ENV: "production", SITE_MODE: "ful" })).toBe("coming-soon");
    expect(siteMode({ VERCEL_ENV: "production", SITE_MODE: "full" })).toBe("full");
    expect(siteMode({ VERCEL_ENV: "preview" })).toBe("full");
  });
  it("never shows placeholders in production", () => {
    expect(showPlaceholders({ VERCEL_ENV: "production", SITE_MODE: "full" })).toBe(false);
    expect(showPlaceholders({ VERCEL_ENV: "preview" })).toBe(true);
  });
});

describe("formatting", () => {
  it("uses Indian time for opening hours", () => {
    const at = (iso: string) => isOpen("05:00:00", "22:00:00", new Date(iso));
    expect(at("2026-12-24T23:30:00Z")).toBe(true); // 05:00 in India
    expect(at("2026-12-24T23:29:59Z")).toBe(false);
    expect(at("2026-12-25T16:29:59Z")).toBe(true);
    expect(at("2026-12-25T16:30:00Z")).toBe(false); // 22:00 in India
  });
  it("formats times, phones and links", () => {
    expect([clock("05:00:00"), clock("12:30:00"), clock("00:00:00")]).toEqual(["5 AM", "12:30 PM", "12 AM"]);
    expect(displayPhone("+919886781967")).toBe("98867 81967");
    expect(whatsappUrl(undefined, "Hi")).toBeNull();
    expect(whatsappUrl("+91 98765 43210", "Hi there")).toBe("https://wa.me/919876543210?text=Hi%20there");
  });
});

describe("content", () => {
  it("keeps the supplied waiver word for word", () => {
    const flat = (s: string) => s.replace(/^\s*>\s?/gm, "").replace(/[*_\\]/g, "").replace(/\s+/g, " ").trim();
    const plan = flat(readFileSync("LMF-FINAL-PLAN.md", "utf8"));
    const waiver = legalTexts.find((t) => t.type === "waiver")!;
    for (const part of [waiver.title, ...waiver.body.split("\n\n"), waiver.consent_label!]) expect(plan).toContain(flat(part));
  });
  it("has an up-to-date seed file", () => {
    expect(readFileSync("supabase/seed.sql", "utf8")).toBe(buildSeed());
  });
});
