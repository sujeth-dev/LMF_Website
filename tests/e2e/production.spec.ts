import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

const paths = ["/", "/gym-training", "/online-coaching", "/programs", "/about", "/locations", "/contact", "/health-disclaimer", "/programs/strength-training", "/programs/lean-fit"];

test("production never shows an unconfirmed fact", async ({ page }) => {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    // Full source, so data passed to the browser is checked too.
    const html = await page.content();
    for (const word of ["Kammanahalli", "HRBR", "1,600", "1600", "4.6", "12+", "Jerai", "Founding", "No long-term", "[Trainer", "[Member", "[Price", "[ Photo", "Placeholder", "placeholders", "are placeholder", "Steam", "Preview note", "awaited", "5 AM"])
      expect(html.includes(word), `${path} shows "${word}"`).toBe(false);
    expect(await page.locator("footer").innerText()).toContain("98867 81967");
  }
});

test("unfinished terms are not reachable in production", async ({ request }) => {
  expect((await request.get("/terms")).status()).toBe(404);
});

test("test payments do not exist in production, even correctly signed", async ({ page, request }) => {
  const sql = (q: string) => fetch("http://127.0.0.1:54400/owner-sql", { method: "POST", body: q });
  // A confirmed plan, and the database switch left on by mistake: the site must still refuse.
  await sql(`insert into public.plans (slug, type, program_slug, name, duration_months, price_inr, is_placeholder)
    values ('lean-fit-2-month', 'online', 'lean-fit', 'Lean Fit, 2 months', 2, 4321, false)`);
  const body = JSON.stringify({ id: "e", type: "paid", providerOrderId: "o", providerPaymentId: "p", amountInr: 1 });
  const signature = createHmac("sha256", "dummy-payments:test-secret").update(body).digest("hex");
  const res = await request.post("/api/payments/dummy", { data: body, headers: { "x-signature": signature, "content-type": "text/plain" } });
  expect(res.status()).toBe(404);
  expect((await request.get("/checkout/pay/00000000-0000-4000-8000-000000000000")).status()).toBe(404);
  expect((await request.get("/checkout/lean-fit-3-month")).status()).toBe(404);
  await page.goto("/checkout/lean-fit-2-month");
  await expect(page.getByText("Online payment is not open yet")).toBeVisible();
  await expect(page.locator("main form")).toHaveCount(0);
});

test("the live site may be listed by search engines, private parts may not", async ({ page, request }) => {
  for (const path of paths) {
    const res = await page.goto(path);
    expect(res!.headers()["x-robots-tag"], path).toBeUndefined();
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://lmf.example${path === "/" ? "" : path}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://lmf.example/images/lmf-share.jpg");
    expect((await page.locator('meta[name="description"]').getAttribute("content"))!.length, path).toBeGreaterThan(30);
  }
  for (const path of ["/login", "/member", "/admin", "/checkout/lean-fit-3-month", "/api/payments/razorpay"])
    expect((await request.get(path, { maxRedirects: 0 })).headers()["x-robots-tag"], path).toContain("noindex");
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of paths.slice(1)) expect(map).toContain(`<loc>https://lmf.example${path}</loc>`);
  expect(map).not.toMatch(/login|member|admin|checkout|terms/);
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://lmf.example/sitemap.xml");
});

test("landing mode serves only the landing page", async ({ page, request }) => {
  const site = "http://localhost:3201";
  await page.goto(site);
  await expect(page.getByText("Our new website is coming soon.")).toBeVisible();
  await expect(page.locator("nav,form")).toHaveCount(0);
  for (const path of [...paths.slice(1), "/terms", "/coming-soon", "/admin", "/member", "/login", "/checkout/lean-fit-3-month", "/api/payments/dummy"]) {
    const res = await request.get(site + path, { maxRedirects: 0 });
    expect([res.status(), new URL(res.headers().location ?? "/", site).pathname], path).toEqual([307, "/"]);
  }
  expect((await request.get(`${site}/brand/logos/lmf-symbol-red.svg`)).status()).toBe(200);
  expect((await request.get(site)).headers()["x-robots-tag"]).toContain("noindex");
});
