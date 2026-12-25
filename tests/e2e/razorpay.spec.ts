// Razorpay's test mode, with a stand-in for Razorpay's servers and payment window.
import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { accept, check, google, memberships, orders, person, sql, toSummary, type Person } from "./helpers";

test.use({ baseURL: "http://localhost:3101" });
test.beforeEach(({ page }) => page.setExtraHTTPHeaders({ "x-real-ip": `10.7.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` }));

const hex = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");
const razorpay = async (path: string, data?: object) => (await fetch(`http://127.0.0.1:54399/rzp${path}`, data && { method: "POST", body: JSON.stringify(data) })).json();
const newPayment = (order: string, more: object = {}) => ({ id: `pay_${randomUUID().slice(0, 8)}`, order_id: order, amount: 333300, currency: "INR", status: "captured", captured: true, refund_status: null, ...more });
function hook(request: APIRequestContext, event: string, payment: object, secret = "hook-secret", provider = "razorpay_test") {
  const data = JSON.stringify({ event, payload: { payment: { entity: payment } } });
  return request.post(`/api/payments/${provider}`, { data, headers: { "content-type": "text/plain", "x-razorpay-signature": hex(secret, data) } }).then((r) => r.status());
}
/** Stands in for checkout.js: pressing Pay answers at once with what the test chose. */
async function toWindow(page: Page, p: Person) {
  await page.route("https://checkout.razorpay.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: "window.Razorpay = function (o) { window.rzp = o; this.open = () => window.dispatchEvent(new Event('opened')); };" }));
  await toSummary(page, p);
  await accept(page).check();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await expect(page.getByText("Razorpay test mode. No money moves.")).toBeVisible();
  await page.getByRole("button", { name: "Pay ₹3,333" }).click();
  return (await orders(p))[0];
}
const answer = (page: Page, paymentId: string, signature: string) =>
  page.evaluate(([id, s]) => (window as unknown as { rzp: { handler(r: object): void } }).rzp.handler({ razorpay_payment_id: id, razorpay_signature: s }), [paymentId, signature]);

async function adminRefunds(browser: Browser, paymentId: string, said: string) {
  const admin = await (await browser.newContext({ baseURL: "http://localhost:3101" })).newPage();
  const email = `rzpadmin${randomUUID().slice(0, 8)}@example.com`;
  await sql(`insert into users (role, name, email) values ('admin', 'Rzp Admin', '${email}')`);
  await google(admin, email);
  await expect(admin.locator(".side")).toBeVisible();
  admin.on("dialog", (d) => d.accept());
  await admin.goto(`/admin/payments?q=${paymentId}`);
  await admin.getByRole("button", { name: "Refund Test Buyer" }).click();
  await expect(admin.getByText(said)).toBeVisible();
  await admin.context().close();
}

test("pay in Razorpay's window, then an admin refunds it", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const p = person();
  const order = await toWindow(page, p);
  const sent = (await razorpay("/orders")).find((o: { id: string }) => o.id === order.provider_order_id);
  expect(sent).toMatchObject({ amount: 333300, currency: "INR", receipt: order.id, payment: { capture: "automatic" } });
  expect(await page.evaluate(() => { const { key, order_id, prefill } = (window as unknown as { rzp: Record<string, unknown> }).rzp; return { key, order_id, prefill }; }))
    .toEqual({ key: "rzp_test_key", order_id: order.provider_order_id, prefill: { email: p.email, contact: `+91${p.phone}` } });
  expect(await page.content()).not.toContain("rzp-secret");
  await page.evaluate(() => (window as unknown as { rzp: { modal: { ondismiss(): void } } }).rzp.modal.ondismiss());
  await expect(page.getByText("You closed the payment window.")).toBeVisible();
  await check(page);
  await page.getByRole("button", { name: "Pay ₹3,333" }).click();

  const payment = newPayment(order.provider_order_id);
  await razorpay("/set", payment);
  await answer(page, payment.id, hex("rzp-secret", `${order.provider_order_id}|${payment.id}`));
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
  // The webhook says the same again, twice, and an old failure arrives late.
  for (const event of ["payment.captured", "payment.captured", "payment.failed"]) expect(await hook(page.request, event, payment)).toBe(200);
  expect(await memberships(p)).toHaveLength(1);
  expect(await sql(`select status, provider from payments where order_id = '${order.id}'`)).toEqual([{ status: "paid", provider: "razorpay_test" }]);

  await adminRefunds(browser, payment.id, "Refund recorded.");
  expect(await sql(`select status from payments where order_id = '${order.id}'`)).toEqual([{ status: "refunded" }]);
});

test("a forged return or report activates nothing; the webhook alone is enough", async ({ page, request }) => {
  const p = person();
  const order = await toWindow(page, p);
  const payment = newPayment(order.provider_order_id);
  await razorpay("/set", payment);
  await answer(page, payment.id, hex("guess", `${order.provider_order_id}|${payment.id}`));
  await expect(page.getByRole("heading", { name: "Payment pending." })).toBeVisible();
  expect(await hook(request, "payment.captured", payment, "guess")).toBe(401);
  expect(await hook(request, "payment.captured", payment, "hook-secret", "razorpay")).toBe(404);
  // Paid less than the price, a sale made outside this site, and a refund that overtakes its payment.
  expect(await hook(request, "payment.captured", { ...payment, id: "pay_less", amount: 100 })).toBe(200);
  expect(await hook(request, "payment.captured", newPayment("order_elsewhere"))).toBe(200);
  expect(await hook(request, "refund.processed", { ...payment, refund_status: "full" })).toBe(500);
  expect(await memberships(p)).toEqual([]);
  // First try fails, the second goes through.
  expect(await hook(request, "payment.failed", newPayment(order.provider_order_id, { status: "failed", captured: false }))).toBe(200);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Payment failed." })).toBeVisible();
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Pay ₹3,333" })).toBeEnabled();
  expect(await hook(request, "payment.captured", payment)).toBe(200);
  expect(await memberships(p)).toHaveLength(1);
  // The refund Razorpay sends again now counts.
  expect(await hook(request, "refund.processed", { ...payment, refund_status: "full" })).toBe(200);
  expect(await sql(`select status from payments where provider_payment_id = '${payment.id}'`)).toEqual([{ status: "refunded" }]);
});

test("a window that closed early, and a refund Razorpay takes time over", async ({ page, request, browser }) => {
  const p = person();
  const order = await toWindow(page, p);
  const payment = newPayment(order.provider_order_id, { status: "authorized", captured: false });
  await razorpay("/set", payment);
  await answer(page, payment.id, hex("rzp-secret", `${order.provider_order_id}|${payment.id}`));
  await expect(page.getByRole("heading", { name: "Payment pending." })).toBeVisible();
  expect(await memberships(p)).toEqual([]);
  expect(await hook(request, "payment.captured", { ...payment, status: "captured", captured: true })).toBe(200);
  await page.getByRole("link", { name: "Check again" }).click();
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible();
  await razorpay("/set", { ...payment, slow: true });
  await adminRefunds(browser, payment.id, "Refund sent.");
  const status = () => sql(`select status from payments where order_id = '${order.id}'`);
  expect(await status()).toEqual([{ status: "paid" }]);
  expect(await hook(request, "refund.processed", { ...payment, status: "refunded", captured: true, refund_status: "full" })).toBe(200);
  expect(await status()).toEqual([{ status: "refunded" }]);
});
