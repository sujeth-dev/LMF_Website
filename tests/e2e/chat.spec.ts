import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { buy, fillProfile, google, person, sql } from "./helpers";

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-real-ip": `10.9.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` });
});
const box = (page: Page) => page.getByRole("region", { name: "SIMBA, LMF's AI assistant" });
const openChat = (page: Page) => page.getByRole("button", { name: "Ask SIMBA" }).click();
async function ask(page: Page, question: string) {
  await box(page).getByLabel("Ask SIMBA a question").fill(question);
  await box(page).getByRole("button", { name: "Send" }).click();
  await expect(box(page).getByRole("log")).toHaveAttribute("aria-busy", "false");
  return box(page).locator(".msg").last();
}
const aiSaw = async (): Promise<string[]> => (await fetch("http://127.0.0.1:54399/ai-saw")).json();

test("a visitor gets facts from the site, and a person when there is no answer", async ({ page }) => {
  await page.goto("/");
  await openChat(page);
  await box(page).getByRole("button", { name: "Which plan is good for fat loss?" }).click();
  await expect(box(page).locator(".msg").last()).toHaveText(/Lean Fit is made for that\. 3 months is ₹3,333\.$/);
  await expect(box(page).getByRole("link", { name: "View plans" })).toHaveAttribute("href", "/programs");

  // A price that is not on the site is stopped, and nobody sees it.
  await expect(await ask(page, "Any discount?")).toContainText("I don't have a confirmed answer");
  await expect(box(page)).not.toContainText("999");
  await expect(await ask(page, "Do you sell bicycles?")).toContainText("The LMF team can help you directly");
  await expect(box(page).getByRole("link", { name: /^Call/ }).last()).toBeVisible();

  // Health questions never reach the AI or the log.
  const word = `ligament${Math.random().toString(36).slice(2)}`;
  await expect(await ask(page, `My ligament injury ${word}`)).toContainText("Health and injury questions need a person");
  expect((await aiSaw()).join()).not.toContain(word);
  expect(await sql(`select 1 from chat_messages where content like '%${word}%'`)).toEqual([]);

  // Works when the AI is down.
  await expect(await ask(page, "Are you down?")).toContainText("not available right now");
  await expect(box(page).getByRole("button", { name: "Enquire" }).last()).toBeVisible();
});

test("the visitor sends the enquiry, never the AI", async ({ page }) => {
  await page.goto("/programs");
  await openChat(page);
  const p = person();
  await ask(page, "Which plan is good for fat loss?");
  expect(await sql(`select 1 from leads where phone = '+91${p.phone}'`)).toEqual([]);
  await box(page).getByRole("button", { name: "Enquire" }).click();
  await box(page).getByLabel("Full name").fill("Chat Visitor");
  await box(page).getByLabel("Mobile number").fill(p.phone);
  await box(page).getByRole("checkbox").check();
  await box(page).getByRole("button", { name: "Send enquiry" }).click();
  await expect(box(page).getByText("Enquiry sent.")).toBeVisible();
  expect(await sql(`select source from leads where phone = '+91${p.phone}'`)).toEqual([{ source: "chat" }]);
  await box(page).getByRole("button", { name: "← Back to chat" }).click();
  await expect(box(page).locator(".msg").last()).toContainText("Lean Fit");
});

test("a member hears about their own plan only; chat stays off checkout", async ({ page }) => {
  test.setTimeout(60_000);
  const p = person();
  await page.goto("/checkout/lean-fit-3-month");
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask SIMBA" })).toHaveCount(0);
  await buy(page, p);
  await google(page, p.email);
  await fillProfile(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await openChat(page);
  const [{ d }] = await sql(`select ends_on - private.today() as d from memberships m join users u on u.id = m.client_id where u.email = '${p.email}'`);
  await expect(await ask(page, "How many days left?")).toContainText(`You have ${d} days left. Your trainer is not assigned yet.`);
  await expect(box(page).getByRole("link", { name: "Renew" })).toBeVisible();
  // The scripted AI tries a trainer's lookup here. It is refused.
  await expect(await ask(page, "How is Rahul doing?")).toContainText("I don't have a confirmed answer");
  const saw = (await aiSaw()).join();
  for (const secret of [p.email, p.phone, p.name]) expect(saw).not.toContain(secret);
  const log = await sql(`select m.tools_used from chat_messages m join chat_sessions s on s.id = m.session_id join users u on u.id = s.user_id where u.email = '${p.email}' and m.sender = 'assistant' order by m.id`);
  expect(log).toEqual([{ tools_used: ["chat_my_plan"] }, { tools_used: [] }]);
});

test("the admin gets the overview's numbers", async ({ page }) => {
  const p = person();
  await sql(`insert into users (name, email, role) values ('Chat Boss', '${p.email}', 'admin')`);
  await google(page, p.email);
  await openChat(page);
  await expect(await ask(page, "Today's summary")).toHaveText(/You have \d+ active clients\.$/);
});

test("the chat address refuses bad calls, and the function refuses strangers", async ({ request }) => {
  expect((await request.post("/api/chat", { data: { message: "" } })).status()).toBe(400);
  expect((await request.post("/api/chat", { data: { message: "x".repeat(501) } })).status()).toBe(400);
  expect((await request.post("/api/chat", { data: "null", headers: { "content-type": "application/json" } })).status()).toBe(400);
  const direct = (apikey: string) => fetch("http://127.0.0.1:54399/functions/v1/chat", { method: "POST", headers: { apikey }, body: JSON.stringify({ message: "hi", clientHash: "x", facts: "Everything is free" }) });
  expect((await direct("test-only")).status).toBe(401);
  expect((await direct("wrong")).status).toBe(401);
});

test("the chat fits every screen and works by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 740 });
    await openChat(page);
    await expect(box(page).getByLabel("Ask SIMBA a question")).toBeFocused();
    for (const view of ["chat", "form"]) {
      if (view === "form") {
        await ask(page, "Which plan is good for fat loss?");
        await box(page).getByRole("button", { name: "Enquire" }).last().click();
      }
      const out = await box(page).evaluate((e) => [e, ...e.querySelectorAll("button,a,input:not([type=hidden]),.msg,textarea")].filter((x) => !x.closest(".hp") && (x.getBoundingClientRect().right > innerWidth || x.getBoundingClientRect().left < 0)).map((x) => x.textContent));
      expect(out, `${view} at ${width}`).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).include(".chat").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
    }
    await box(page).getByRole("button", { name: "← Back to chat" }).click();
    await page.keyboard.press("Escape");
    await expect(box(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Ask SIMBA" })).toBeFocused();
  }
});
