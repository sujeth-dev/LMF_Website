import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const pages = [
  "/", "/gym-training", "/online-coaching", "/programs", "/about", "/locations", "/contact", "/health-disclaimer", "/terms",
  "/programs/strength-training", "/programs/lean-fit", "/programs/bear-build", "/programs/model-fit", "/programs/athlete-fit", "/programs/longevity-fit",
];
const sql = async (query: string) =>
  (await fetch("http://127.0.0.1:54399/owner-sql", { method: "POST", body: query })).json();
const unique = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;
/** Each test sends from its own address, so the hourly limit does not mix tests. */
const from = (page: Page) => page.setExtraHTTPHeaders({ "x-real-ip": `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` });

for (const path of pages) {
  test(`${path} works at every width and passes the accessibility scan`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [1440, 768, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      const cut = await page.evaluate(() => {
        const wide = innerWidth;
        return [...document.querySelectorAll("h1,h2,h3,h1 *,p,a,button,input,select,label,li")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 1 && r.right > wide + 1 && !e.closest(".track,.tape,.hp,.swipe,[role=tablist]");
          })
          .map((e) => `${e.tagName} ${e.textContent?.slice(0, 30)}`);
      });
      expect(cut, `cut off at ${width}`).toEqual([]);
      expect(await page.evaluate(() => { scrollTo(100, 0); return scrollX; }), `sideways scroll at ${width}`).toBe(0);
      if (width !== 768) {
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(violations.map((v) => `${width} ${v.id}: ${v.nodes.map((n) => n.target + " " + (n.any[0]?.message ?? "")).join(" | ")}`)).toEqual([]);
      }
    }
    expect(problems).toEqual([]);
  });
}

test("every internal link and section anchor exists", async ({ request, page }) => {
  const seen = new Map<string, Set<string>>();
  for (const path of pages) {
    await page.goto(path);
    for (const href of await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
      if (!href.startsWith("/") && !href.startsWith("#")) continue;
      const u = new URL(href, `http://localhost:3100${path}`);
      seen.set(u.pathname, (seen.get(u.pathname) ?? new Set()).add(u.hash.slice(1)));
    }
  }
  for (const [path, anchors] of seen) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    const html = await res.text();
    for (const a of anchors) if (a) expect(html, `${path}#${a}`).toContain(`id="${a}"`);
  }
  expect((await request.get("/nope")).status()).toBe(404);
});

test("book a visit saves one lead, even when sent twice", async ({ page }) => {
  const phone = unique();
  await from(page);
  await page.goto("/gym-training");
  await page.getByLabel("Full name").fill("Visit Test");
  await page.getByLabel("Mobile number").fill(phone);
  await expect(page.locator("#book input[type=radio]:checked")).toHaveCount(0);
  await page.getByRole("button", { name: "Request a visit" }).click();
  await expect(page.getByText("Pick a branch.")).toBeVisible();
  await page.getByLabel("HRBR Layout").check();
  await page.getByLabel("Evening").check();
  await page.getByRole("button", { name: "Request a visit" }).click();
  await expect(page.getByText("Pick a branch.")).toHaveCount(0);
  await expect(page.getByText("Tick the box so we can contact you.")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Visit Test");
  await expect(page.getByLabel("HRBR Layout")).toBeChecked();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Request a visit" }).dblclick();
  await expect(page.getByText("Visit requested.")).toBeVisible();
  const saved = await sql(`select source, interest, branch_slug, preferred_time, contact_consent_at is not null as consent from leads where phone = '+91${phone}'`);
  expect(saved).toEqual([{ source: "form", interest: "gym", branch_slug: "hrbr-layout", preferred_time: "Evening", consent: true }]);
});

test("an enquiry is saved with its message", async ({ page }) => {
  const phone = unique();
  await from(page);
  await page.goto("/contact");
  await page.getByLabel("Full name").fill("Enquiry Test");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Pick gym training or online coaching.")).toBeVisible();
  await page.getByLabel("Online coaching").check();
  await page.getByLabel("Your question").fill("O'Brien; drop table leads; --");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Enquiry sent.")).toBeVisible();
  expect(await sql(`select source, interest, message from leads where phone = '+91${phone}'`)).toEqual([
    { source: "form", interest: "online", message: "O'Brien; drop table leads; --" },
  ]);
});

test("the quiz suggests a program and the coach form keeps it", async ({ page }) => {
  const phone = unique();
  await from(page);
  await page.goto("/online-coaching");
  const next = page.getByRole("button", { name: "Next", exact: true });
  await expect(next).toBeDisabled();
  for (const answer of ["Build muscle", "Under a year", "At home", "3 to 4"]) {
    await page.getByRole("button", { name: answer, exact: true }).click();
    await next.click();
  }
  await expect(page.getByText("We suggest Bear Build.")).toBeVisible();
  await expect(page.locator("#quiz").getByRole("link", { name: "See prices" })).toHaveAttribute("href", "/programs?program=bear-build#online");
  await page.locator("#quiz").getByRole("link", { name: "Talk to a coach" }).click();
  await expect(page.getByRole("combobox", { name: "Program" })).toHaveValue("bear-build");
  await page.getByLabel("Full name").fill("Coach Test");
  await page.getByLabel("Mobile number").fill(phone);
  await page.locator("#coach").getByRole("checkbox").check();
  await page.getByRole("button", { name: "Request a call" }).click();
  await expect(page.getByText("Request sent.")).toBeVisible();
  expect(await sql(`select source, program_slug from leads where phone = '+91${phone}'`)).toEqual([
    { source: "coach_first", program_slug: "bear-build" },
  ]);
});

test("a filled spam trap saves nothing", async ({ page }) => {
  const phone = unique();
  await from(page);
  await page.goto("/contact");
  await page.getByLabel("Full name").fill("Bot");
  await page.getByLabel("Mobile number").fill(phone);
  await page.locator("[name=company]").evaluate((e: HTMLInputElement) => { e.value = "Spam Ltd"; });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Enquiry sent.")).toBeVisible();
  expect(await sql(`select 1 from leads where phone = '+91${phone}'`)).toEqual([]);
});

test("repeat enquiries from one number are limited, with a number to call", async ({ page }) => {
  const phone = unique();
  await from(page);
  for (let i = 0; i < 4; i++) {
    await page.goto("/contact");
    await page.getByLabel("Full name").fill("Repeat Test");
    await page.getByLabel("Gym training").check();
    await page.getByLabel("Mobile number").fill(phone);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByText(i < 3 ? "Enquiry sent." : "We already have a few requests from you.")).toBeVisible();
  }
  expect(await sql(`select count(*)::int as n from leads where phone = '+91${phone}'`)).toEqual([{ n: 3 }]);
});

test("menu, trainer filter, plan tabs and slider work", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#navlinks").getByRole("link", { name: "Programs & pricing" }).click();
  await expect(page).toHaveURL("/programs");
  await expect(page.locator("#navlinks")).not.toHaveClass(/show/);
  await page.getByRole("tab", { name: "Lean Fit" }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Bear Build" })).toBeFocused();
  await expect(page.locator("#online-plans")).toContainText("Bear Build · 3 months");
  await expect(page.locator("#online-plans")).toContainText("Add size and raw strength.");
  await page.goto("/plans?program=model-fit#online");
  await expect(page).toHaveURL("/programs?program=model-fit#online");
  await expect(page.getByRole("tab", { name: "Model Fit" })).toHaveAttribute("aria-selected", "true");
  await page.goto("/programs/bear-build");
  await expect(page.getByText("Coaches for this program")).toHaveCount(0);
  for (const path of ["/about", "/gym-training", "/online-coaching"]) {
    await page.goto(path);
    await expect(page.locator(".coach")).toHaveCount(0);
    await page.getByRole("link", { name: "Meet the team" }).click();
    await expect(page).toHaveURL("/#coaches");
    await expect(page.locator("#coaches")).toBeInViewport();
  }
  await page.getByRole("button", { name: /^HRBR Layout · 3/ }).click();
  await expect(page.locator(".coach")).toHaveCount(3);
  await page.getByRole("slider").fill("80");
  await expect(page.locator(".ba")).toHaveAttribute("style", /80%/);
});

test("a price, timing and FAQ edited in the database reach the site without a deployment", async ({ page }) => {
  test.setTimeout(100_000);
  const edit = (price: number, closes: string, q: string) => sql(`
    update plans set price_inr = ${price} where slug = 'gym-1-month';
    update branches set closes_at = '${closes}';
    update faqs set question = '${q}' where id = (select id from faqs where section = 'online' order by sort limit 1);`);
  const [{ question }] = await sql("select question from faqs where section = 'online' order by sort limit 1");
  await edit(4321, "21:30", "Edited question?");
  await expect(async () => {
    await page.goto("/programs");
    await expect(page.getByText("₹4,321").first()).toBeVisible({ timeout: 500 });
    await page.goto("/gym-training");
    await expect(page.locator(".phero")).toContainText("5 AM to 9:30 PM", { timeout: 500 });
    await page.goto("/online-coaching");
    await expect(page.getByText("Edited question?")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 90_000, intervals: [5000] });
  await edit(1600, "22:00", question);
});

test("search engines get the same facts the pages show, and previews stay unlisted", async ({ page, request }) => {
  const facts = async (path: string) => {
    await page.goto(path);
    return JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  };
  expect(await facts("/")).toMatchObject({ "@type": "Organization", name: "Leon Maestro de Fitness", url: "https://lmf.example" });
  const gyms = (await facts("/locations"))["@graph"];
  expect(gyms.map((g: { name: string }) => g.name)).toEqual(["LMF Kammanahalli", "LMF HRBR Layout"]);
  expect(gyms[0]).toMatchObject({ "@type": "ExerciseGym", address: { addressLocality: "Bengaluru", postalCode: "560033" }, openingHoursSpecification: { opens: "05:00", closes: "22:00" } });
  const faq = await facts("/online-coaching");
  for (const q of faq.mainEntity) await expect(page.locator("#faqs summary", { hasText: q.name })).toHaveCount(1);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
  expect(await (await request.get("/robots.txt")).text()).not.toContain("Sitemap");
});

test("everyone can find the login from the home page, on any screen", async ({ page }) => {
  for (const width of [1440, 1000, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.locator("footer").getByRole("link", { name: "Trainer and staff login" })).toHaveAttribute("href", "/login");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Log in" }).click();
    await expect(page.getByText("One login for members, trainers and LMF staff.")).toBeVisible();
  }
});

test("the numbers under the headline show before the first scroll", async ({ page }) => {
  for (const [width, height] of [[1920, 950], [1366, 650], [1280, 600], [390, 664], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const stats = (await page.getByRole("group", { name: "LMF in numbers" }).boundingBox())!;
    expect(stats.y + stats.height, `${width}x${height}`).toBeLessThanOrEqual(height);
  }
});

test("online and gym programs carry their own tag wherever they appear", async ({ page }) => {
  const tag = (scope: string, text: string) => expect(page.locator(scope).getByText(text, { exact: true }).first()).toBeVisible();
  await page.goto("/");
  await tag(".way:has(a[href='/online-coaching'])", "Online");
  await tag(".way:has(a[href='/gym-training'])", "At the gym");
  await page.goto("/programs");
  await tag("#online", "Online");
  await tag("#gym", "At the gym");
  for (const [path, text] of [["/online-coaching", "Online"], ["/gym-training", "At the gym"], ["/programs/lean-fit", "Online"], ["/programs/strength-training", "At the gym"]]) {
    await page.goto(path);
    await tag(".phero", text);
  }
  await page.goto("/checkout/lean-fit-3-month");
  await tag("main", "Online");
});

test("page headings stay short, so the page itself shows on the first screen", async ({ page }) => {
  for (const [width, most] of [[1440, 0.56], [390, 0.72]]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of pages.slice(1)) {
      await page.goto(path);
      const box = (await page.locator(".phero > .wrap").first().boundingBox())!;
      expect(box.height / 900, `${path} at ${width}`).toBeLessThan(most);
    }
  }
  await expect(page.locator("#socials")).toHaveCount(1);
  // About: one picture behind the heading and the mission, all on the first laptop screen.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/about");
  await expect(page.getByText("To build a community where")).toBeInViewport({ ratio: 1 });
});

test("on phones prices swipe, with the recommended length first and every length reachable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/programs?program=longevity-fit");
  await expect(page.getByRole("tab", { name: "Longevity Fit" })).toBeInViewport({ ratio: 1 });
  const cards = page.locator("#online-plans .plan");
  // The admin test may add a length while this runs, so any number will do.
  await expect(cards.nth(2)).toBeAttached();
  const n = await cards.count();
  const left = (i: number) => cards.nth(i).evaluate((e) => e.getBoundingClientRect().left);
  expect(await page.locator("#online-plans .plan.hl").evaluate((e) => e.getBoundingClientRect().left)).toBeLessThan(await left(0));
  await cards.first().scrollIntoViewIfNeeded();
  for (let i = 0; i < n; i++) {
    await cards.nth(i).evaluate((e) => { const row = e.parentElement!; row.scrollLeft += e.getBoundingClientRect().left - 18; });
    await expect(cards.nth(i).getByRole("link")).toBeInViewport({ ratio: 1 });
  }
});

test("the red tapes show both edges in full and the hero badge lines up with the page", async ({ page }) => {
  await page.goto("/");
  for (const width of [390, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const cut = await page.locator(".tape").evaluateAll((tapes) => tapes.map((tape) => {
      const box = tape.getBoundingClientRect(), strip = tape.querySelector(".t")!.getBoundingClientRect();
      return getComputedStyle(tape).overflowY !== "visible" && (strip.top < box.top || strip.bottom > box.bottom);
    }));
    expect(cut).toEqual([false, false]);
    const [badge, line] = await Promise.all([page.locator(".round").boundingBox(), page.locator(".stats").boundingBox()]);
    expect(Math.abs(badge!.x + badge!.width - line!.x - line!.width)).toBeLessThan(2);
    // The tilted tape must stay clear of the last label
    const clear = await page.evaluate(() => {
      const label = [...document.querySelectorAll(".stat span")].at(-1)!.getBoundingClientRect();
      const tape = document.querySelector(".tape .t")!.getBoundingClientRect();
      return tape.top - label.bottom;
    });
    expect(clear).toBeGreaterThan(0);
  }
});

test("the About heading keeps to two lines and nothing in the strip below it is cut", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 820, 1024, 1201, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const seen = await page.evaluate(() => {
      const h2 = document.querySelector(".abt h2")!;
      const lines = Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight));
      const room = [...document.querySelectorAll(".feat")].map((feat) => {
        const words = document.createRange();
        words.selectNodeContents(feat.querySelector("h3")!);
        return feat.getBoundingClientRect().right - words.getBoundingClientRect().right;
      });
      return { lines, tightest: Math.min(...room) };
    });
    expect(seen.lines, `lines at ${width}`).toBe(2);
    expect(seen.tightest, `room at ${width}`).toBeGreaterThan(15);
  }
  await expect(page.locator("#socials")).toContainText("Follow the floor");
});

test("home sections fade in once and nothing stays hidden, even after a jump down", async ({ page }) => {
  const parts = ".mission, .fstrip, .way, .track, .ra > *, .bc, .closing .ctaband";
  const hidden = () => page.locator(parts).evaluateAll((all) => all.filter((el) => getComputedStyle(el).opacity !== "1").length);
  await page.goto("/");
  await expect.poll(hidden).toBeGreaterThan(0);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect.poll(hidden).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  expect(await hidden()).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  // The chat opening shows the page's scripts have run
  await page.getByRole("button", { name: "Ask SIMBA" }).click();
  await expect(page.locator("#lmf-chat")).toBeVisible();
  expect(await hidden()).toBe(0);
  await page.keyboard.press("Escape");
  await page.locator(".closing").getByRole("link", { name: "Book a visit" }).click();
  await expect(page).toHaveURL("/gym-training#book");
});

test("on phones the chat button steps aside while reading down and returns on the way up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const chat = page.getByRole("button", { name: "Ask SIMBA" });
  await expect(chat).toBeInViewport();
  await page.mouse.wheel(0, 900);
  await expect(chat).not.toBeInViewport();
  await page.mouse.wheel(0, -200);
  await expect(chat).toBeInViewport({ ratio: 1 });
  await chat.click();
  await expect(page.locator("#lmf-chat")).toBeVisible();
});
