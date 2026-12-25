import { createHmac, randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const sql = async (query: string) => (await fetch("http://127.0.0.1:54399/owner-sql", { method: "POST", body: query })).json();
type Person = { name: string; email: string; phone: string };
const person = (): Person => {
  const n = String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  return { name: "Test Buyer", email: `buyer${n}@example.com`, phone: `9${n}` };
};
const orders = (p: Person) => sql(`select o.id, o.status, o.amount_inr, o.provider_order_id, w.waiver_version, w.terms_version from checkout_orders o left join waiver_acceptances w on w.order_id = o.id where o.email = '${p.email}'`);
const memberships = (p: Person) => sql(`select m.starts_on::text, m.ends_on::text, o.kind from memberships m join checkout_orders o on o.id = m.order_id where o.email = '${p.email}' order by m.starts_on`);

test.beforeEach(({ page }) => page.setExtraHTTPHeaders({ "x-real-ip": `10.1.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` }));

async function toSummary(page: Page, p: Person, plan = "lean-fit-3-month") {
  await page.goto(`/checkout/${plan}`);
  await page.getByLabel("Full name").fill(p.name);
  await page.getByLabel("Email").fill(p.email);
  await page.getByLabel("Mobile number").fill(p.phone);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
}
const accept = (page: Page) => page.getByRole("checkbox", { name: /I have read, understood and agreed/ });
async function buy(page: Page, p: Person) {
  await toSummary(page, p);
  await accept(page).check();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await page.getByRole("button", { name: "Payment succeeds" }).click();
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
}
async function google(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await page.getByLabel("Google account").fill(email);
  await page.getByRole("button", { name: "Use account" }).click();
}
async function phoneCode(page: Page, phone: string, code: string) {
  await page.goto("/login");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Verify and log in" }).click();
}
async function fillProfile(page: Page) {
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
async function check(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => { scrollTo(100, 0); return scrollX; }), `sideways scroll at ${width} on ${page.url()}`).toBe(0);
    await expect(page.locator("h1")).toHaveCount(1);
    const faults = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const small = [...document.querySelectorAll("input[type=checkbox]")].filter((e) => box(e).width < 20 || box(e).height < 20).map(() => "small tick box");
      const cut = [...document.querySelectorAll("h1,h2,p,a,button,input,select,label,.st,.kv b")]
        .filter((e) => box(e).width > 1 && !e.closest(".tblwrap,.track,.tape,.hp") && (box(e).right > innerWidth + 1 || (e.matches(".st,.pill") && e.scrollWidth > e.clientWidth + 1)))
        .map((e) => `cut off: ${e.textContent}`);
      return [...small, ...cut];
    });
    expect(faults, `${page.url()} at ${width}`).toEqual([]);
    if (/\/(member|trainer|admin)/.test(page.url())) await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${page.url()} ${width} ${v.id}: ${v.nodes.map((n) => n.target + " " + (n.any[0]?.message ?? "")).join(" | ")}`)).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test("buy, pay, log in with Google, fill the profile, renew and upgrade", async ({ page }) => {
  test.setTimeout(90_000);
  const p = person();
  // From the plan page to the summary.
  await page.goto("/online-coaching?program=lean-fit");
  await expect(page.getByRole("link", { name: "Buy 3 months" })).toHaveAttribute("href", "/checkout/lean-fit-3-month");
  await page.goto("/programs/lean-fit");
  await page.getByRole("link", { name: "Buy this program" }).click();
  await expect(page.getByText("buying is off")).toHaveCount(0);
  await page.getByRole("link", { name: "Buy 3 months" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await check(page);
  await toSummary(page, p);
  await check(page);
  // The waiver, word for word from the database, and never ticked for the buyer.
  const [waiver] = await sql("select body, consent_label from legal_texts where type = 'waiver'");
  for (const line of waiver.body.split("\n\n")) await expect(page.locator(".waiver")).toContainText(line);
  await expect(page.locator("form")).toContainText(waiver.consent_label);
  await expect(accept(page)).not.toBeChecked();
  await page.getByRole("button", { name: "Pay ₹3,333" }).click();
  await expect(page.getByText("Tick the box to continue.")).toBeVisible();
  expect(await orders(p)).toEqual([]);

  await accept(page).check();
  await page.getByRole("button", { name: "Pay ₹3,333" }).click();
  await check(page);
  await page.getByRole("button", { name: "Payment fails" }).click();
  await expect(page.getByRole("heading", { name: "Payment failed." })).toBeVisible();
  await page.getByRole("link", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Payment stays pending" }).click();
  await expect(page.getByRole("heading", { name: "Payment pending." })).toBeVisible();
  expect(await memberships(p)).toEqual([]);
  await page.getByRole("link", { name: "Back to payment" }).click();
  await page.getByRole("button", { name: "Payment succeeds" }).click();
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
  // The page does not repeat contact details to whoever holds the link.
  expect(await page.content()).not.toContain(p.email);
  expect(await page.content()).not.toContain(p.phone);
  await check(page);
  expect(await orders(p)).toMatchObject([{ status: "paid", amount_inr: 3333, waiver_version: "2026-12-25", terms_version: "awaiting-lmf" }]);

  // First login opens the profile and nothing else.
  await google(page, p.email);
  await expect(page).toHaveURL(/\/member\/setup$/);
  await page.goto("/member/membership");
  await expect(page).toHaveURL(/\/member\/setup$/);
  await check(page);
  await fillProfile(page);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Tick the box so your trainer")).toBeVisible();
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("61.5");
  await expect(page.getByLabel("Gender")).toHaveValue("female");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Test." })).toBeVisible();
  await check(page);

  // Signed-in buyers go straight to the summary, and accept the waiver again.
  await page.getByRole("link", { name: "Membership", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Membership." })).toBeVisible();
  await check(page);
  for (const link of [page.getByRole("link", { name: "Renew", exact: true }), page.getByRole("link", { name: /6 months/ })]) {
    await link.click();
    await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
    await expect(accept(page)).not.toBeChecked();
    await accept(page).check();
    await page.getByRole("button", { name: /^Pay/ }).click();
    await page.getByRole("button", { name: "Payment succeeds" }).click();
    await page.getByRole("link", { name: "See your membership" }).click();
    await expect(page.getByRole("heading", { name: "Membership." })).toBeVisible();
  }
  const all = await memberships(p);
  expect(all.map((m: { kind: string }) => m.kind)).toEqual(["new", "renewal", "upgrade"]);
  for (const i of [1, 2]) expect(Date.parse(all[i].starts_on) - Date.parse(all[i - 1].ends_on)).toBe(86_400_000);
  expect((await orders(p)).every((o: { waiver_version: string }) => o.waiver_version)).toBe(true);

  // Roles: a member cannot open staff pages, and logging out closes everything.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/member$/);
  expect((await page.context().cookies()).filter((c) => c.name.startsWith("sb-")).every((c) => c.httpOnly && c.secure)).toBe(true);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/member");
  await expect(page).toHaveURL(/\/login$/);
});

test("buy, then log in with a phone code; the other login is explained, not opened", async ({ page }) => {
  const p = person();
  await buy(page, p);
  await phoneCode(page, p.phone, "000000");
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify and log in" }).click();
  await expect(page).toHaveURL(/\/member\/setup$/);
  await fillProfile(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Test." })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await google(page, p.email);
  await expect(page.getByRole("heading", { name: "Try your other login." })).toBeVisible();
  await page.goto("/member");
  await expect(page).toHaveURL(/\/login$/);
});

test("unknown logins get help, and the page does not say who is a member", async ({ page }) => {
  await google(page, person().email);
  await expect(page.getByRole("heading", { name: "No plan found." })).toBeVisible();
  await check(page);
  await page.goto("/login");
  await check(page);
  const { phone } = person();
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("has a plan with us, a code is on its way")).toBeVisible();
  await check(page);
  expect(await sql(`select 1 from auth.users where phone = '91${phone}'`)).toEqual([]);
  await page.goto("/auth/callback?code=made-up");
  await expect(page.getByText("Google sign-in did not finish.")).toBeVisible();
});

test("a changed page cannot skip the waiver or lower the price", async ({ page }) => {
  const p = person();
  const set = (name: string, value: string) => page.locator(`input[name=${name}]`).evaluate((el, v) => { (el as HTMLInputElement).value = v; }, value);
  const pay = page.getByRole("button", { name: /^Pay/ });
  await toSummary(page, p);
  // Sends some other value in place of a tick.
  await accept(page).evaluate((el) => { (el as HTMLInputElement).type = "hidden"; (el as HTMLInputElement).value = "no"; });
  await pay.click();
  await expect(page.getByText("Tick the box to continue.")).toBeVisible();
  for (const [field, value, message] of [["shown_amount", "1", "The price was updated."], ["waiver_version", "2020-01-01", "The terms changed"], ["terms_version", "", "The terms changed"]]) {
    await toSummary(page, p);
    await accept(page).check();
    await set(field, value);
    await pay.click();
    await expect(page.getByText(message)).toBeVisible();
  }
  expect(await orders(p)).toEqual([]);
  // The visitor's own key cannot create orders or activate payments either.
  for (const [fn, args] of [["create_checkout_order", { p_request_id: randomUUID() }], ["apply_payment_event", { p_provider: "dummy" }]] as const) {
    const res = await fetch(`http://127.0.0.1:54399/rest/v1/rpc/${fn}`, { method: "POST", headers: { authorization: "Bearer test-only" }, body: JSON.stringify(args) });
    expect(res.ok).toBe(false);
  }
});

test("discount codes", async ({ page }) => {
  const code = `T${Math.floor(Math.random() * 1e8)}`;
  await sql(`insert into discount_codes (code, percent_off, usage_limit) values ('${code}', 10, 1)`);
  const p = person();
  await toSummary(page, p);
  await page.getByLabel("Discount code").fill("NOPE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("NOPE is not a valid code")).toBeVisible();
  await page.getByLabel("Discount code").fill(code.toLowerCase());
  await page.getByRole("button", { name: "Apply" }).click();
  await accept(page).check();
  await page.getByRole("button", { name: "Pay ₹3,000" }).click();
  await expect(page.getByRole("heading", { name: "₹3,000" })).toBeVisible();
  await toSummary(page, person());
  await page.getByLabel("Discount code").fill(code);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("is not a valid code")).toBeVisible();
});

test("payment reports: only signed ones count, and only once", async ({ page, request }) => {
  const p = person();
  await toSummary(page, p);
  await accept(page).check();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await expect(page.getByRole("button", { name: "Payment succeeds" })).toBeVisible();
  const [order] = await orders(p);
  const send = (event: object, provider = "dummy", secret = "test-secret") => {
    const body = JSON.stringify({ id: "x", type: "paid", providerOrderId: order.provider_order_id, providerPaymentId: `pay_${order.id}`, amountInr: 3333, ...event });
    return request.post(`/api/payments/${provider}`, { data: body, headers: { "content-type": "text/plain", "x-signature": createHmac("sha256", `dummy-payments:${secret}`).update(body).digest("hex") } });
  };
  const id = randomUUID();
  expect((await send({ id }, "dummy", "guess")).status()).toBe(401);
  expect((await request.post("/api/payments/dummy", { data: "{}" })).status()).toBe(401);
  expect((await send({ id }, "razorpay")).status()).toBe(404);
  expect((await send({ id: randomUUID(), amountInr: 1 })).status()).toBe(200);
  expect(await memberships(p)).toEqual([]);
  // The same report five times at once, then a fresh report of the same payment.
  for (const res of await Promise.all(Array.from({ length: 5 }, () => send({ id })))) expect(res.status()).toBe(200);
  await send({ id: randomUUID() });
  expect(await memberships(p)).toHaveLength(1);
  expect(await sql(`select 1 from payments where order_id = '${order.id}'`)).toHaveLength(1);
});

test("private pages: closed to visitors, right role only, never indexed or stored", async ({ page, request }) => {
  for (const path of ["/member", "/member/setup", "/member/membership", "/trainer", "/admin", "/admin/anything"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([res.status(), new URL(res.headers().location, "http://x").pathname], path).toEqual([307, "/login"]);
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  }
  for (const role of ["trainer", "admin"]) {
    const { email } = person();
    await sql(`insert into users (name, email, role) values ('Staff Person', '${email}', '${role}')`);
    await page.context().clearCookies();
    await google(page, email);
    await expect(page).toHaveURL(new RegExp(`/${role}$`));
    const res = await page.goto(`/${role}`);
    expect(res!.headers()["cache-control"]).toContain("no-store");
    await check(page);
    await page.goto(role === "trainer" ? "/admin" : "/trainer");
    await expect(page).toHaveURL(new RegExp(`/${role}$`));
    await page.goto("/member");
    await expect(page).toHaveURL(new RegExp(`/${role}$`));
  }
});
