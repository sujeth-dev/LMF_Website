import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const sql = async (query: string) => (await fetch("http://127.0.0.1:54399/owner-sql", { method: "POST", body: query })).json();
export type Person = { name: string; email: string; phone: string };
export const person = (): Person => {
  const n = String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  return { name: "Test Buyer", email: `buyer${n}@example.com`, phone: `9${n}` };
};
export const orders = (p: Person) => sql(`select o.id, o.status, o.amount_inr, o.provider_order_id, w.waiver_version, w.terms_version from checkout_orders o left join waiver_acceptances w on w.order_id = o.id where o.email = '${p.email}'`);
export const memberships = (p: Person) => sql(`select m.starts_on::text, m.ends_on::text, o.kind from memberships m join checkout_orders o on o.id = m.order_id where o.email = '${p.email}' order by m.starts_on`);


export async function toSummary(page: Page, p: Person, plan = "lean-fit-3-month") {
  await page.goto(`/checkout/${plan}`);
  await page.getByLabel("Full name").fill(p.name);
  await page.getByLabel("Email").fill(p.email);
  await page.getByLabel("Mobile number").fill(p.phone);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}
export const accept = (page: Page) => page.getByRole("checkbox", { name: /I have read, understood and agreed/ });
export async function buy(page: Page, p: Person) {
  await toSummary(page, p);
  await accept(page).check();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await page.getByRole("button", { name: "Payment succeeds" }).click();
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
}
export async function google(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await page.getByLabel("Google account").fill(email);
  await page.getByRole("button", { name: "Use account" }).click();
}
/** Logs in with a code sent to an email address or a mobile number. */
export async function loginCode(page: Page, to: string, code: string) {
  await page.goto("/login");
  await page.getByLabel("Email or mobile number").fill(to);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Verify and log in" }).click();
}
export async function fillProfile(page: Page) {
  await page.getByLabel("Age").fill("31");
  await page.getByLabel("Gender").selectOption("female");
  await page.getByLabel("Height (cm)").fill("165");
  await page.getByLabel("Weight (kg)").fill("61.5");
  await page.getByLabel("Main goal").selectOption("Lose fat");
  await page.getByLabel("Training experience").selectOption("new");
  await page.getByLabel("Where will you train?").selectOption("home");
  await page.getByLabel("Preferred workout time").selectOption("morning");
  await page.getByLabel("Equipment you can use").fill("Dumbbells");
  await page.getByLabel("Injuries or health conditions").fill("None");
}
export async function check(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page).toHaveTitle(/LMF/); // Next adds it just after the page itself.
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => { scrollTo(100, 0); return scrollX; }), `sideways scroll at ${width} on ${page.url()}`).toBe(0);
    await expect(page.locator("h1")).toHaveCount(1);
    const faults = () => page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const small = [...document.querySelectorAll("input[type=checkbox]")].filter((e) => !e.closest("[hidden]") && (box(e).width < 20 || box(e).height < 20)).map(() => "small tick box");
      const cut = [...document.querySelectorAll("h1,h2,p,a,button,input,select,label,.st,.kv b")]
        .filter((e) => box(e).width > 1 && !e.closest(".tblwrap,.track,.tape,.hp,.side nav,.segs,.rvlist,.rvform .pgrp") && (box(e).right > innerWidth + 1 || (e.matches(".st,.pill") && e.scrollWidth > e.clientWidth + 1)))
        .map((e) => `cut off: ${e.textContent}`);
      // The portal menu may scroll sideways, but the open page must be in view and no label squeezed.
      const nav = document.querySelector(".side nav");
      const lost = nav ? [...nav.querySelectorAll("a")].filter((a) => a.scrollWidth > a.clientWidth + 1 || (a.ariaCurrent && (box(a).left < box(nav).left - 1 || box(a).left + 60 > box(nav).right))).map((a) => `menu: ${a.textContent}`) : [];
      return [...small, ...cut, ...lost];
    });
    await expect.poll(faults, { message: `${page.url()} at ${width}`, timeout: 3000 }).toEqual([]);
    if (/\/(member|trainer|admin)/.test(page.url())) await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${page.url()} ${width} ${v.id}: ${v.nodes.map((n) => n.target + " " + (n.any[0]?.message ?? "")).join(" | ")}`)).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}
