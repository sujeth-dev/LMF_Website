import { expect, test, type Browser, type Page } from "@playwright/test";
import { accept, buy, check, fillProfile, google, person, sql, type Person } from "./helpers";

// One full workflow for each role, each in its own browser, on the same data.
const open = async (browser: Browser) => {
  const ip = `10.2.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  return (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": ip } })).newPage();
};
const named = (first: string): Person => {
  const p = person();
  return { ...p, name: `${first} ${p.phone.slice(-6).split("").map((d) => "abcdefghij"[Number(d)]).join("")}` };
};
async function admin(browser: Browser) {
  const page = await open(browser);
  const p = named("Boss");
  await sql(`insert into users (name, email, role) values ('${p.name}', '${p.email}', 'admin')`);
  await google(page, p.email);
  await expect(page.getByRole("heading", { name: "Overview." })).toBeVisible();
  page.on("dialog", (d) => d.accept());
  return page;
}
async function addTrainer(boss: Page, t: Person) {
  await boss.goto("/admin/trainers");
  const box = boss.getByRole("form", { name: "Add a trainer" });
  if (!(await box.isVisible())) await boss.getByText("Add a trainer", { exact: true }).click();
  await box.getByLabel("Name").fill(t.name);
  await box.getByLabel("Login email").fill(t.email);
  await box.getByLabel("WhatsApp number").fill(t.phone);
  await box.getByLabel("Title").fill("Strength coach");
  await box.getByRole("button", { name: "Add trainer" }).click();
  await expect(boss.getByRole("heading", { name: t.name })).toBeVisible();
}
async function member(browser: Browser, p: Person) {
  const page = await open(browser);
  await buy(page, p);
  await google(page, p.email);
  await fillProfile(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { name: `Hello, ${p.name.split(" ")[0]}.` })).toBeVisible();
  return page;
}
const pdf = Buffer.from("%PDF-1.4\n%%EOF\n");
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("sign-up to plan, check-in, pause and refund, through all three portals", async ({ browser }) => {
  test.setTimeout(240_000);
  const [c, t, other] = [named("Member"), named("Coach"), named("Second")];
  const boss = await admin(browser);
  await addTrainer(boss, t);
  await addTrainer(boss, other);
  const client = await member(browser, c);
  await expect(client.getByText("LMF assigns your trainer")).toBeVisible();

  // Admin checks the sign-up and gives the client a trainer.
  await boss.goto("/admin/pending");
  const signup = boss.getByRole("form", { name: `Approve for ${c.name}` });
  await signup.getByRole("combobox").selectOption({ label: `${t.name} (0/30)` });
  await signup.getByRole("button", { name: "Approve" }).click();
  await expect(signup).toHaveCount(0);

  // Trainer sees this client, and writes both plans.
  const coach = await open(browser);
  await google(coach, t.email);
  await expect(coach.getByRole("heading", { name: "Today." })).toBeVisible();
  // One new client, so one thing to do: write the plan.
  await expect(coach.getByText("1 thing to do. Start at the top.")).toBeVisible();
  await expect(coach.getByText("No workout or diet plan yet")).toBeVisible();
  await expect(coach.getByRole("link", { name: `Write plan ${c.name}` })).toHaveAttribute("href", /^\/trainer\/plans\?client=/);
  await check(coach);
  await coach.getByRole("navigation", { name: "Trainer portal" }).getByRole("link", { name: "My clients" }).click();
  await check(coach);
  await coach.getByRole("link", { name: c.name }).click();
  await expect(coach.getByText("Dumbbells")).toBeVisible();
  await expect(coach.locator("main")).not.toContainText("₹");
  await check(coach);
  const clientUrl = coach.url();
  await coach.getByRole("link", { name: "Edit plans →" }).click();
  const workout = coach.getByRole("form", { name: "Workout plan" });
  await workout.getByRole("button", { name: "Save workout plan" }).click();
  await expect(workout.getByRole("alert")).toHaveText("Write the plan or choose a file.");
  // A ready-made plan fills the week in. Then each day is changed by picking; only the chosen one is open.
  await check(coach);
  await workout.getByRole("button", { name: /^Beginner, 3 days/ }).click();
  await expect(workout.getByRole("button", { name: "Monday Full body A, 4 exercises" })).toBeVisible();
  await workout.getByRole("button", { name: /^Monday/ }).click();
  await workout.getByRole("button", { name: "Remove Plank" }).click();
  await workout.getByRole("button", { name: /^Monday/ }).click();
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
    await workout.getByRole("button", { name: new RegExp(`^${day}`) }).click();
    if (["Monday", "Wednesday", "Friday"].includes(day)) {
      await workout.getByRole("button", { name: "Make it a rest day" }).click();
      await expect(workout.getByRole("button", { name: `${day} Rest` })).toBeVisible();
      await workout.getByRole("button", { name: "Add exercise" }).click();
    }
    await workout.getByLabel(`What is ${day} for?`).fill(`Squat day ${day.slice(0, 3)}`);
    const search = workout.getByLabel("Search exercises or type your own");
    await search.fill("back sq");
    await search.press("Enter");
    await workout.getByRole("button", { name: "Core", exact: true }).click();
    await workout.getByRole("button", { name: /^Plank 3 x 40 sec/ }).click();
    await workout.getByLabel("Sets of Back squat").selectOption("5");
    await workout.getByLabel("Reps or time of Back squat").fill("5");
    await expect(workout.getByRole("list", { name: `${day} exercises` }).getByRole("listitem")).toHaveCount(2);
  }
  await workout.getByRole("button", { name: "Move Plank up" }).click();
  await workout.getByRole("button", { name: "Move Plank down" }).click();
  await check(coach);
  await expect(workout.getByRole("button", { name: "Monday Squat day Mon, 2 exercises" })).toBeVisible();
  await expect(workout.getByText("Not saved", { exact: true })).toBeVisible();
  await workout.getByLabel("Notes for the whole week").fill("Warm up first");
  await workout.getByLabel("Add a file (optional)").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html>not a pdf") });
  await workout.getByRole("button", { name: "Save workout plan" }).click();
  await expect(workout.getByRole("alert")).toHaveText("Use a PDF, JPG, PNG or WebP file.");
  await expect(workout.getByRole("button", { name: "Monday Squat day Mon, 2 exercises" })).toBeVisible();
  await workout.getByLabel("Add a file (optional)").setInputFiles({ name: "plan.pdf", mimeType: "application/pdf", buffer: pdf });
  await workout.getByRole("button", { name: "Save workout plan" }).click();
  await expect(coach.getByRole("status").filter({ hasText: "Workout plan saved." })).toBeVisible();
  await workout.getByRole("button", { name: "Save as a new 4-week plan" }).click();
  await expect(coach.getByRole("status").filter({ hasText: "New 4-week plan saved." })).toBeVisible();
  await expect(workout.getByText("Week 1 of 4.")).toBeVisible();
  await check(coach);
  await coach.getByRole("button", { name: "Diet", exact: true }).click();
  const diet = coach.getByRole("form", { name: "Diet plan" });
  await diet.getByRole("button", { name: "Start from blank" }).click();
  await diet.getByRole("button", { name: /^Breakfast/ }).click();
  await diet.getByLabel("Search foods or type your own").fill("3 eggs");
  await diet.getByRole("button", { name: "Add “3 eggs”" }).click();
  await diet.getByRole("button", { name: "Grains" }).click();
  await diet.getByRole("button", { name: /^rotis/ }).click();
  await check(coach);
  await diet.getByLabel("Diet notes").fill("Eat more protein");
  await diet.getByRole("button", { name: "Save diet plan" }).click();
  await expect(coach.getByRole("status").filter({ hasText: "Diet plan saved." })).toBeVisible();
  await check(coach);
  // The trainer keeps this plan for the next client. A name is used once.
  for (const again of [false, true]) {
    await diet.getByRole("button", { name: "Save as ready-made for other clients" }).click();
    await diet.getByLabel("Name this ready-made plan").fill("Eggs and rotis");
    await diet.getByRole("button", { name: "Save ready-made" }).click();
    if (again) await expect(diet.getByRole("alert")).toHaveText("You already have a ready-made plan with this name.");
    else await expect(coach.getByRole("status").filter({ hasText: "is in your ready-made plans" })).toBeVisible();
  }
  await diet.getByRole("button", { name: "Use a different plan" }).click();
  await check(coach);
  coach.on("dialog", (d) => d.accept());
  await diet.getByRole("button", { name: "Eggs and rotis", exact: true }).click();
  await expect(diet.getByRole("button", { name: "Breakfast 3 eggs, 2 rotis" })).toBeVisible();
  await diet.getByRole("button", { name: "Use a different plan" }).click();
  await diet.getByRole("button", { name: "Remove Eggs and rotis" }).click();
  await expect(diet.getByRole("button", { name: "Eggs and rotis", exact: true })).toHaveCount(0);
  await coach.goto("/trainer/plans");
  await expect(coach.getByRole("link", { name: /^Write plan/ })).toHaveCount(0);
  await expect(coach.getByText("Week 1 of 4")).toBeVisible();
  await check(coach);

  // Client reads the plan and its file, and checks in with a photo.
  await client.goto("/member");
  const today = client.locator(".wkrow [aria-pressed=true]");
  await expect(today).toContainText(/Squat day.*Today/);
  await expect(client.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", new RegExp(`wa.me/91${t.phone}`));
  await check(client);
  // A half-done workout survives a reload. Finishing it saves the weights for the trainer.
  const kg = client.getByLabel("Back squat, weight in kg");
  await expect(client.getByLabel("Plank, weight in kg")).toHaveCount(0);
  await kg.fill("62.5");
  await expect(client.getByRole("checkbox", { name: /Back squat/ })).toBeChecked();
  await client.reload();
  await expect(kg).toHaveValue("62.5");
  await kg.fill("9999");
  await client.getByRole("button", { name: "Finish workout" }).click();
  await expect(client.getByRole("status").filter({ hasText: "Check the weight for Back squat." })).toBeVisible();
  await kg.fill("62.5");
  await client.getByRole("button", { name: "Finish workout" }).click();
  await expect(client.getByRole("status").filter({ hasText: "Workout saved." })).toBeVisible();
  await client.reload();
  await expect(today).toContainText("Done");
  await check(client);
  await coach.goto(clientUrl);
  await expect(coach.locator(".wkday")).toContainText("62.5 kg");
  await expect(coach.locator(".wks").getByRole("button", { name: "Finish workout" })).toHaveCount(0);
  await check(coach);
  // Undo brings the weight back. Another day of the week can be done today, and shows the last weight.
  await client.getByRole("button", { name: "Undo" }).click();
  await expect(kg).toHaveValue("62.5");
  await client.getByRole("button", { name: "Finish workout" }).click();
  await expect(client.getByRole("status").filter({ hasText: "Workout saved." })).toBeVisible();
  await client.locator(".wkrow button:not(.done)").first().click();
  await expect(client.getByText("Last time 62.5 kg")).toBeVisible();
  await kg.fill("65");
  await client.getByRole("button", { name: "Finish workout" }).click();
  await expect(client.getByText("Back squat 65 kg, up from 62.5 kg")).toBeVisible();
  // The new best becomes a picture, without the member's weight on it.
  await client.getByRole("link", { name: "Make a share card" }).click();
  const card = client.getByRole("img", { name: "Card preview. Back squat, 65 kg" });
  await expect(card).toHaveAttribute("data-ready", "true");
  await check(client);
  const saving = client.waitForEvent("download");
  await client.getByRole("button", { name: "Save picture" }).click();
  expect((await saving).suggestedFilename()).toBe("lmf-best.png");
  await client.getByRole("button", { name: "This week" }).click();
  await expect(client.getByRole("img", { name: /^Card preview. 2 workouts done/ })).toBeVisible();
  await client.goto("/member/plan");
  await expect(client.getByRole("heading", { name: "Week 1 of 4." })).toBeVisible();
  await expect(client.getByText("Last 65 kg").first()).toBeVisible();
  const file = (await client.getByRole("link", { name: "Open the file" }).getAttribute("href"))!;
  const got = await client.request.get(file);
  expect([got.status(), got.headers()["content-type"], (await got.body()).toString()]).toEqual([200, "application/pdf", pdf.toString()]);
  await check(client);
  await client.getByRole("link", { name: "Diet" }).click();
  await expect(client.getByText("Eat more protein")).toBeVisible();
  await client.getByRole("checkbox", { name: "Breakfast" }).check();
  await expect(client.getByText("1 of 1")).toBeVisible();
  await check(client);
  await client.goto("/member/progress");
  await check(client);
  const form = client.getByRole("form", { name: "Weekly check-in" });
  await form.getByLabel("Weight (kg)").fill("5");
  await form.getByRole("button", { name: "Send check-in" }).click();
  await expect(form.getByRole("alert")).toHaveText("Enter the weight in kg, for example 72.5.");
  await form.getByLabel("Weight (kg)").fill("60.5");
  await form.getByLabel("How did the week go?").fill("Slept well");
  await form.getByLabel("Photo (optional)").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await expect(form.getByText("Photo ready.")).toBeVisible();
  await form.getByRole("button", { name: "Send check-in" }).click();
  await expect(client.getByText("Your check-in is in.")).toBeVisible();
  await expect(client.getByText("1 kg down")).toBeVisible();
  const photo = client.getByRole("img", { name: /Progress photo/ });
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const photoUrl = (await photo.getAttribute("src"))!;
  await check(client);

  // The trainer answers it with a quick reply and their own words. The client sees them.
  await coach.goto("/trainer");
  await expect(coach.getByText("1 thing to do. Start at the top.")).toBeVisible();
  await coach.getByRole("link", { name: `Answer ${c.name}` }).click();
  await expect(coach.getByText("Slept well")).toBeVisible();
  await expect(coach.getByText("1 kg down")).toBeVisible();
  await expect(coach.getByRole("definition").filter({ hasText: /^2$/ })).toBeVisible(); // Two workouts that week.
  await check(coach);
  const reply = coach.getByRole("form", { name: `Reply to ${c.name}`, exact: true });
  await expect(reply.getByRole("button", { name: "Mark done, no reply" })).toBeVisible();
  await reply.getByRole("button", { name: "Good week. Keep going." }).click();
  await expect(reply.getByRole("textbox")).toHaveValue("Good week. Keep going.");
  await reply.getByRole("textbox").fill("Great week.");
  await reply.getByRole("button", { name: "Send reply" }).click();
  await expect(coach.getByRole("heading", { name: "All done." })).toBeFocused();
  // A reply can be corrected afterwards.
  await coach.getByText("Change reply").click();
  const fix = coach.getByRole("form", { name: `Change the reply to ${c.name}` });
  await fix.getByLabel("Your reply").fill("Great week. Keep the depth.");
  await check(coach);
  await fix.getByRole("button", { name: "Save reply" }).click();
  await expect(coach.getByRole("status").filter({ hasText: "Reply sent." })).toBeVisible();
  await expect(fix).toBeHidden();
  // Two older weeks added by the trainer make a list: one is skipped, and finishing one opens the other.
  await coach.getByText("A client sent their weight another way?").click();
  const backup = coach.getByRole("form", { name: "Add a check-in for a client" });
  await backup.getByLabel("Weight (kg)").fill("60");
  await backup.getByRole("button", { name: "Add check-in" }).click();
  await expect(backup.getByRole("alert")).toHaveText("That week already has a check-in.");
  for (const n of [2, 1]) {
    await backup.getByLabel("Week of").selectOption({ index: n });
    await backup.getByLabel("Weight (kg)").fill(String(60 + n));
    await backup.getByRole("button", { name: "Add check-in" }).click();
    await expect(coach.getByRole("definition").filter({ hasText: "62 kg" })).toBeVisible();
    await expect(backup.getByLabel("Weight (kg)")).toHaveValue("");
  }
  await expect(coach.getByRole("list", { name: "Waiting" }).getByRole("listitem")).toHaveCount(2);
  await check(coach);
  await reply.getByRole("textbox").fill("Half written");
  await reply.getByRole("button", { name: "Skip for now" }).click();
  await expect(coach.getByRole("definition").filter({ hasText: "61 kg" })).toBeVisible();
  await expect(reply.getByRole("textbox")).toHaveValue("");
  await reply.getByRole("button", { name: "Mark done, no reply" }).click();
  await expect(coach.getByRole("definition").filter({ hasText: "62 kg" })).toBeVisible();
  await expect(reply.getByRole("textbox")).toHaveValue("Half written");
  await reply.getByRole("textbox").fill("");
  await reply.getByRole("button", { name: "Mark done, no reply" }).click();
  await expect(coach.getByRole("heading", { name: "All done." })).toBeVisible();
  await coach.goto("/trainer");
  await expect(coach.getByText("Nothing left to do. New tasks show here.")).toBeVisible();
  await check(coach);
  await coach.goto("/trainer/attendance");
  await expect(coach.getByRole("link", { name: c.name })).toBeVisible();
  await check(coach);
  await client.goto("/member");
  await expect(client.getByText("Great week. Keep the depth.")).toBeVisible();

  // Files and pages of this client are closed to everyone else.
  const stranger = await open(browser);
  expect(new URL((await stranger.request.get(file, { maxRedirects: 0 })).headers().location, "http://x").pathname).toBe("/login");
  await google(stranger, other.email);
  await expect(stranger.getByRole("heading", { name: "Today." })).toBeVisible();
  for (const path of [file, photoUrl]) expect((await stranger.request.get(path)).status()).toBe(404);
  expect((await stranger.goto(clientUrl))!.status()).toBe(404);
  await stranger.goto("/trainer/clients");
  await expect(stranger.getByText(c.name)).toHaveCount(0);
  expect((await boss.request.get(file)).status()).toBe(200);
  expect((await boss.request.get(photoUrl)).status()).toBe(404);

  // Client asks for a pause and a refund. The receipt is theirs and the admin's, not the trainer's.
  await client.goto("/member/membership");
  await client.getByText("Pause my plan").click();
  const pause = client.getByRole("form", { name: "Pause my plan" });
  await pause.getByLabel("For how many days?").fill("7");
  await pause.getByRole("button", { name: "Send request" }).click();
  await expect(client.getByText(/^Pause ·/)).toBeVisible();
  await client.getByText("Ask for a refund", { exact: true }).click();
  const refund = client.getByRole("form", { name: "Ask for a refund" });
  await refund.getByLabel("Reason").fill("Moving away");
  await refund.getByRole("button", { name: "Send request" }).click();
  await expect(client.getByText(/^Refund ·/)).toBeVisible();
  await check(client);
  const receipt = (await client.getByRole("link", { name: /^Receipt/ }).getAttribute("href"))!;
  const paper = await client.request.get(receipt);
  expect([paper.status(), (await paper.body()).subarray(0, 5).toString()]).toEqual([200, "%PDF-"]);
  expect((await coach.request.get(receipt)).status()).toBe(404);
  await client.getByRole("link", { name: "Edit profile details" }).click();
  await expect(client.getByLabel("Starting weight (kg)")).toHaveValue("61.5");
  await client.getByLabel("Equipment you can use").fill("Full gym");
  await client.getByRole("checkbox").check();
  await client.getByRole("button", { name: "Save details" }).click();
  await expect(client.getByText("Saved", { exact: true })).toBeVisible();
  await check(client);

  await boss.goto("/admin/pending");
  await check(boss);
  for (let left = 2; left > 0; left--) {
    const next = boss.getByRole("form", { name: `Approve for ${c.name}` });
    await expect(next).toHaveCount(left);
    await next.first().getByRole("button", { name: "Approve" }).click();
    await expect(next).toHaveCount(left - 1);
  }
  const [paid] = await sql(`select p.status, m.ends_on - m.starts_on as days from payments p join memberships m on m.id = p.membership_id join users u on u.id = p.client_id where u.email = '${c.email}'`);
  expect(paid.status).toBe("refunded");
  await client.goto("/member");
  await expect(client.getByText("Paused until")).toBeVisible();

  // The client's page in admin: resume, extend, then deactivate, which closes their login.
  await boss.goto(`/admin/clients?q=${c.phone}`);
  await check(boss);
  await boss.getByRole("link", { name: c.name }).click();
  const panel = boss.getByRole("complementary", { name: c.name });
  await check(boss);
  await panel.getByRole("button", { name: "Resume now" }).click();
  await expect(panel.locator(".st", { hasText: "Active" })).toBeVisible();
  await panel.getByText("Extend the plan").click();
  await panel.getByLabel("Days to add").fill("3");
  await panel.getByRole("button", { name: "Extend" }).click();
  await expect(boss.getByRole("status").filter({ hasText: "Plan extended." })).toBeVisible();
  const [after] = await sql(`select m.ends_on - m.starts_on as days from memberships m join users u on u.id = m.client_id where u.email = '${c.email}'`);
  expect(after.days).toBe(paid.days - 7 + 3);
  await panel.getByRole("button", { name: "Deactivate client" }).click();
  await expect(panel.getByRole("button", { name: "Reactivate" })).toBeVisible();
  await client.goto("/member");
  await expect(client.getByText("This account has no access right now.")).toBeVisible();
  await coach.goto("/trainer/clients");
  await expect(coach.getByText(c.name)).toHaveCount(0);
});

test("lead to client by a payment link, where the waiver still applies", async ({ browser }) => {
  test.setTimeout(90_000);
  const l = named("Walkin");
  await sql(`insert into leads (request_id, name, phone, email, source, interest, message, contact_consent_at) values (gen_random_uuid(), '${l.name}', '+91${l.phone}', '${l.email}', 'form', 'online', 'Please call', now())`);
  const boss = await admin(browser);
  await boss.goto(`/admin/leads?q=${l.phone}`);
  const card = (column: string) => boss.getByRole("region", { name: column }).getByRole("article");
  await expect(card("New")).toContainText("Please call");
  await check(boss);
  await card("New").getByRole("button", { name: "Mark contacted" }).click();
  await card("Contacted").getByRole("button", { name: "Start trial" }).click();
  await card("Trial").getByText("Convert to client").first().click();
  await card("Trial").getByRole("button", { name: "Convert to client" }).click();
  await card("Joined").getByRole("link", { name: "View client" }).click();
  const panel = boss.getByRole("complementary", { name: l.name });
  await panel.getByText("Send a payment link").click();
  await panel.getByLabel("Plan", { exact: true }).selectOption({ label: "Lean Fit, 1 month · ₹1,111" });
  await panel.getByRole("button", { name: "Make the link" }).click();
  const link = await panel.getByRole("textbox", { name: "Payment link" }).inputValue();
  await expect(panel.locator(".linkout").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", new RegExp(`wa.me/91${l.phone}`));
  expect((await sql(`select 1 from memberships m join users u on u.id = m.client_id where u.email = '${l.email}'`))).toEqual([]);

  // The link holder types other contact details; the plan still goes to the right client.
  const buyer = await open(browser);
  await buyer.goto(link);
  expect(await buyer.content()).not.toContain(l.phone);
  const typed = named("Typed");
  await buyer.getByLabel("Full name").fill(typed.name);
  await buyer.getByLabel("Email").fill(typed.email);
  await buyer.getByLabel("Mobile number").fill(typed.phone);
  await buyer.getByRole("button", { name: "Continue" }).click();
  await buyer.getByRole("button", { name: /^Pay/ }).click();
  await expect(buyer.getByText("Tick the box to continue.")).toBeVisible();
  await accept(buyer).check();
  await buyer.getByRole("button", { name: /^Pay/ }).click();
  await buyer.getByRole("button", { name: "Payment succeeds" }).click();
  await expect(buyer.getByRole("heading", { name: "You're in." })).toBeVisible();
  await expect(buyer.getByText(`code sent to the number ending ${l.phone.slice(-4)}`)).toBeVisible();
  expect(await sql(`select 1 from memberships m join users u on u.id = m.client_id join waiver_acceptances w on w.order_id = m.order_id where u.email = '${l.email}'`)).toHaveLength(1);

  await sql(`update payment_links set expires_at = now() where id = '${new URL(link).searchParams.get("link")}'`);
  await buyer.goto(link);
  await expect(buyer.getByRole("heading", { name: "This link has expired" })).toBeVisible();
});

test("plans, codes, payments and reports", async ({ browser }) => {
  test.setTimeout(120_000);
  const boss = await admin(browser);
  await check(boss);
  await boss.goto("/admin/trainers");
  await check(boss);

  await boss.goto("/admin/plans");
  await check(boss);
  await boss.getByText("Add a plan", { exact: true }).click();
  const add = boss.getByRole("form", { name: "Add a plan" });
  await add.getByLabel("Program").selectOption("longevity-fit");
  await add.getByLabel("Length in months").fill("5");
  await add.getByLabel("Price in rupees").fill("5555");
  await add.getByLabel("What is included, one per line").fill("Training plan\nWeekly check-in");
  await add.getByRole("button", { name: "Add plan" }).click();
  const toggle = boss.getByRole("checkbox", { name: "Longevity Fit, 5 months on the website" });
  await expect(toggle).toBeChecked();
  const shop = await open(browser);
  await shop.goto("/checkout/longevity-fit-5-month");
  await expect(shop.getByText("5 months of online coaching")).toBeVisible();
  await toggle.uncheck({ force: true });
  await expect(boss.getByRole("status").filter({ hasText: "Plan is off the website." })).toBeVisible();
  await expect.poll(async () => (await shop.goto("/checkout/longevity-fit-5-month"))!.status()).toBe(404);

  const code = `C${Date.now()}`;
  await boss.getByText("Add a code", { exact: true }).click();
  const codes = boss.getByRole("form", { name: "Add a code" });
  await codes.getByLabel("Code").fill(code);
  await codes.getByLabel("Discount").fill("101");
  await codes.getByRole("button", { name: "Add code" }).click();
  await expect(codes.getByRole("alert")).toHaveText("A percentage can be up to 100.");
  await codes.getByLabel("Discount").fill("50");
  await codes.getByRole("button", { name: "Add code" }).click();
  await expect(boss.getByRole("row", { name: code })).toContainText("50% off");

  // A failed payment shows as money to collect until the buyer pays.
  const p = named("Payer");
  await shop.goto("/checkout/lean-fit-3-month");
  await shop.getByLabel("Full name").fill(p.name);
  await shop.getByLabel("Email").fill(p.email);
  await shop.getByLabel("Mobile number").fill(p.phone);
  await shop.getByRole("button", { name: "Continue" }).click();
  await accept(shop).check();
  await shop.getByRole("button", { name: /^Pay/ }).click();
  await shop.getByRole("button", { name: "Payment fails" }).click();
  await expect(shop.getByRole("heading", { name: "Payment failed." })).toBeVisible();
  const open_ = `/admin/payments?show=open&q=${p.phone}`;
  await boss.goto(open_);
  await expect(boss.getByRole("row", { name: p.name })).toContainText("Failed");
  await check(boss);
  await shop.getByRole("link", { name: "Try again" }).click();
  await shop.getByRole("button", { name: "Payment succeeds" }).click();
  await expect(shop.getByRole("heading", { name: "You're in." })).toBeVisible();
  await boss.goto(open_);
  await expect(boss.getByText("No payments match this.")).toBeVisible();

  for (const range of ["30", "quarter", "year", "custom&from=2026-01-01&to=2026-12-31"]) {
    await boss.goto(`/admin/reports?range=${range}`);
    await expect(boss.getByRole("heading", { name: /^Trainer performance/ })).toBeVisible();
  }
  await check(boss);
  for (const [query, start] of [["format=xlsx", "PK"], ["format=pdf", "%PDF-"], ["kind=clients", "PK"], ["kind=payments", "PK"]]) {
    const res = await boss.request.get(`/admin/reports/export?${query}`);
    expect([res.status(), (await res.body()).subarray(0, start.length).toString()], query).toEqual([200, start]);
    expect((await shop.request.get(`/admin/reports/export?${query}`, { maxRedirects: 0 })).status()).toBe(307);
  }
});
