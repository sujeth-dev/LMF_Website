import { expect, test } from "@playwright/test";

const paths = ["/", "/gym-training", "/online-coaching", "/plans", "/about", "/locations", "/contact", "/health-disclaimer", "/programs/strength-training", "/programs/lean-fit"];

test("production never shows an unconfirmed fact", async ({ page }) => {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    // Full source, so data passed to the browser is checked too.
    const html = await page.content();
    for (const word of ["Kammanahalli", "HRBR", "1,600", "1600", "4.6", "12+", "Jerai", "Founding", "No long-term", "[Trainer", "[Member", "[Price", "[ Photo", "Placeholder", "placeholders", "are placeholder", "Steam", "awaited", "5 AM"])
      expect(html.includes(word), `${path} shows "${word}"`).toBe(false);
    expect(await page.locator("footer").innerText()).toContain("98867 81967");
  }
});

test("unfinished terms are not reachable in production", async ({ request }) => {
  expect((await request.get("/terms")).status()).toBe(404);
});

test("landing mode serves only the landing page", async ({ page, request }) => {
  const site = "http://localhost:3201";
  await page.goto(site);
  await expect(page.getByText("Our new website is coming soon.")).toBeVisible();
  await expect(page.locator("nav,form")).toHaveCount(0);
  for (const path of [...paths.slice(1), "/terms", "/coming-soon", "/admin", "/api/x"]) {
    const res = await request.get(site + path, { maxRedirects: 0 });
    expect([res.status(), new URL(res.headers().location ?? "/", site).pathname], path).toEqual([307, "/"]);
  }
  expect((await request.get(`${site}/brand/logos/lmf-symbol-red.svg`)).status()).toBe(200);
  expect((await request.get(site)).headers()["x-robots-tag"]).toContain("noindex");
});
