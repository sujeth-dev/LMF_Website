import { describe, expect, it } from "vitest";
import { clientTables, reportTables, toSheets } from "../../src/lib/export";
import { fileKind, typeOf } from "../../src/lib/file-kind";
import { addDays, percent, weekOf, weightChange } from "../../src/lib/format";
import { makePdf, printable } from "../../src/lib/pdf";
import { reportRange } from "../../src/lib/report-range";
import { bestLifts, lastLifts, lastOf } from "../../src/lib/lifts";
import { dayStatus, exerciseLines, planWeek, readDiet, readItem, readWeek, splitExercise, takesWeight, writeDiet, writeItem, writeWeek } from "../../src/lib/week-plan";
import { exerciseList, foodList, readyPlans } from "../../src/lib/plan-library";
import { toDo } from "../../src/lib/to-do";
import writeXlsxFile from "write-excel-file/node";
import type { Report } from "../../src/lib/admin";
import type { ClientRow } from "../../src/lib/portal";

const report: Report = {
  revenue: 9999, refunded: 3333, new_clients: 3, renewals: 1, cancellations: 1, leads: 8, leads_joined: 2,
  months: [{ month: "2026-12", revenue: 9999 }],
  plans: [{ name: "Lean Fit, 3 months", clients: 2, sold: 3, revenue: 9999, finished: 4, renewed: 3 }],
  trainers: [{ id: "t", name: "=HYPERLINK(\"x\")", clients: 2, finished: 0, renewed: 0, weeks_due: 8, weeks_done: 6, avg_weight_lost: 1.5 }],
};

describe("dates for check-ins and reports", () => {
  it("starts weeks on Monday", () => {
    expect(["2026-12-21", "2026-12-25", "2026-12-27", "2026-12-28", "2027-01-01"].map(weekOf)).toEqual(["2026-12-21", "2026-12-21", "2026-12-21", "2026-12-28", "2026-12-28"]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("covers the whole range, both ends included", () => {
    expect(reportRange({}, "2026-12-25")).toEqual({ key: "30", from: "2026-11-26", to: "2026-12-25" });
    expect(reportRange({ range: "quarter" }, "2026-12-25").from).toBe("2026-10-01");
    expect(reportRange({ range: "quarter" }, "2026-03-31").from).toBe("2026-01-01");
    expect(reportRange({ range: "year" }, "2026-12-25").from).toBe("2026-01-01");
    expect(reportRange({ range: "custom", from: "2026-02-01", to: "2026-02-28" }, "2026-12-25")).toEqual({ key: "custom", from: "2026-02-01", to: "2026-02-28" });
    for (const [from, to] of [["2026-03-01", "2026-02-01"], ["2026-02-30", "2026-03-01"], ["x", "y"], ["2020-01-01", "2026-01-01"]])
      expect(reportRange({ range: "custom", from, to }, "2026-12-25").from).toBe("2026-11-26");
  });
});

describe("figures in words", () => {
  it("never shows a rate of nothing", () => expect([percent(0, 0), percent(3, 4)]).toEqual(["–", "75%"]));
  it("says which way weight moved", () => expect([weightChange(2.5), weightChange(-1), weightChange(0), weightChange(null)]).toEqual(["2.5 kg down", "1 kg up", "No change", "–"]));
});

describe("workout plan text", () => {
  it("comes back as it was written", () => {
    const week = { days: ["Squat: heavy", "", "Bench", "", "", "", "Walk"], exercises: [["Back squat 5 x 5", "Plank 40 sec"], [], [], [], [], [], ["Walk 30 min"]], notes: "Warm up first.\n\nMon: is not a day line here" };
    expect(readWeek(writeWeek(week))).toEqual(week);
    expect(readWeek("Just notes")).toEqual({ days: Array(7).fill(""), exercises: Array(7).fill([]), notes: "Just notes" });
    // Plans written before exercises had their own day, with bullets in the notes.
    expect(readWeek("Mon: Squat\n\n- Warm up")).toMatchObject({ exercises: Array(7).fill([]), notes: "- Warm up" });
    expect(writeWeek({ days: Array(7).fill(""), exercises: [exerciseLines(" - Squat 5 x 5\n\n• Row"), ...Array(6).fill([])], notes: "" })).toBe("Mon: Workout\n- Squat 5 x 5\n- Row");
    expect(writeWeek({ days: Array(7).fill(" "), exercises: Array(7).fill([]), notes: " " })).toBe("");
  });
});

describe("uploads", () => {
  const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  it("goes by the file, not its name", () => {
    expect(fileKind(bytes("%PDF-1.7"))?.ext).toBe("pdf");
    expect(fileKind(bytes("\xff\xd8\xff\xe0"))?.ext).toBe("jpg");
    expect(fileKind(bytes("\x89PNG\r\n\x1a\n"))?.ext).toBe("png");
    expect(fileKind(bytes("RIFF1234WEBP"))?.ext).toBe("webp");
    for (const bad of ["<svg>", "<html>", "", "RIFF1234WAVE"]) expect(fileKind(bytes(bad))).toBeNull();
    expect([typeOf("a/b.jpg"), typeOf("a/b.html")]).toEqual(["image/jpeg", null]);
  });
});

describe("exports", () => {
  it("holds the same figures as the report page", () => {
    const [business, months, plans, trainers] = reportTables(report);
    expect(business.rows.slice(0, 4)).toEqual([["Revenue in rupees", 9999], ["Refunded in rupees", 3333], ["New clients", 3], ["Renewals", 1]]);
    expect(business.rows.at(-1)).toEqual(["Lead to client", "25%"]);
    expect(months.rows).toEqual([["2026-12", 9999]]);
    expect(plans.rows[0]).toEqual(["Lean Fit, 3 months", 2, 3, 9999, 4, 3, "75%"]);
    expect(trainers.rows[0].slice(1)).toEqual([2, 0, 0, "–", 8, 6, 1.5]);
  });
  it("stores names as text, never as formulas", async () => {
    const sheets = toSheets(reportTables(report), ["All trainers"]);
    expect(sheets[3].data[2][0]).toEqual({ value: "=HYPERLINK(\"x\")", type: String });
    expect((await writeXlsxFile(sheets).toBuffer()).subarray(0, 2).toString()).toBe("PK");
    expect(toSheets(clientTables([]))[0].data).toHaveLength(1);
    expect(clientTables([{ name: "A", status: "no_plan", days_left: 0 } as ClientRow])[0].rows[0].at(-1)).toBe("no plan");
  });
  it("makes a PDF of many pages, with letters its font does not have", async () => {
    expect(printable("₹3,333 – ಅ")).toBe("INR 3,333 - ?");
    const file = await makePdf("Report", ["ಅಆ"], [{ title: "T", head: ["A", "B"], rows: Array.from({ length: 120 }, (_, i) => [`Row ${i}`, i]) }]);
    expect(Buffer.from(file).subarray(0, 5).toString()).toBe("%PDF-");
  });
  it("splits the sets from the exercise only when it is sure", () => {
    expect(["Back squat 5 x 5", "Plank: 3 x 40 sec", "Walk 30 min", "Row – 4×8 @ 60 kg", "Stretch", "21s curls"].map((x) => Object.values(splitExercise(x)))).toEqual([
      ["Back squat", "5 x 5"], ["Plank", "3 x 40 sec"], ["Walk", "30 min"], ["Row", "4×8 @ 60 kg"], ["Stretch", ""], ["21s curls", ""]]);
  });
  it("gives each day one status", () => {
    const at = (day: string, planned = true, done = false) => dayStatus(day, { planned, done, now: "2026-12-31" });
    expect([at("2026-12-29"), at("2026-12-29", true, true), at("2026-12-30", false), at("2026-12-31"), at("2027-01-01")]).toEqual(["left", "done", "rest", "today", "next"]);
  });
  it("asks for a weight only where there is one", () =>
    expect(["5 x 5", "3 × 8 medium", "3 x 40 sec", "30 min", ""].map(takesWeight)).toEqual([true, true, false, false, false]));
  it("counts the weeks of a plan", () =>
    expect(["2026-12-28", "2027-01-03", "2027-01-04", "2027-01-25", "2026-12-01"].map((d) => planWeek("2026-12-28", d))).toEqual([1, 1, 2, 5, 1]));
  it("keeps diet plans as they were written, old ones too", () => {
    const diet = { meals: [[], ["3 eggs", "2 rotis"], [], ["Dal"], [], [], []], notes: "Drink water.\nLunch: not a meal here" };
    expect(readDiet(writeDiet(diet))).toEqual(diet);
    expect(readDiet("Eat more protein")).toEqual({ meals: Array(7).fill([]), notes: "Eat more protein" });
    expect(readDiet("Breakfast: eggs\nDinner: fish").meals).toEqual([[], ["eggs"], [], [], [], ["fish"], []]);
  });
});

describe("weights lifted", () => {
  const log = (week_start: string, day: number, lifts: Record<string, number>) => ({ week_start, day, title: "x", lifts, done_on: week_start });
  const logs = [log("2026-12-28", 0, { "Back squat": 62.5 }), log("2026-12-21", 3, { "back squat": 65, Row: 40 }), log("2026-12-21", 0, { "Back squat": 50, Row: 40 })];
  it("finds the last weight before a workout", () =>
    expect([lastOf(lastLifts(logs, "2026-12-28", 0), "Back Squat"), lastOf(lastLifts(logs, "2026-12-28", 1), "Back squat"), lastOf(lastLifts([], "x"), "Row")]).toEqual([65, 62.5, undefined]));
  it("finds the best, biggest gain first", () =>
    expect(bestLifts(logs).map((b) => [b.name, b.first, b.best, b.on, b.times])).toEqual([["Back squat", 50, 65, "2026-12-21", 3], ["Row", 40, 40, "2026-12-21", 2]]));
});

describe("plans made by picking", () => {
  it("splits a line into parts and puts it back", () => {
    expect(readItem("workout", "Back squat 5 x 5")).toEqual({ name: "Back squat", sets: "5", amount: "5" });
    expect(readItem("workout", "Brisk walk 30 min")).toEqual({ name: "Brisk walk", sets: "", amount: "30 min" });
    expect(readItem("diet", "150 g chicken breast")).toEqual({ name: "chicken breast", sets: "", amount: "150 g" });
    for (const line of ["Back squat 5 x 5", "Plank 3 x 40 sec", "Push-up 3 x max", "Brisk walk 30 min", "Mobility"]) expect(writeItem("workout", readItem("workout", line))).toBe(line);
    for (const line of ["2 rotis", "1 bowl of fruit", "3 eggs or 100 g paneer", "Curd and a handful of nuts", "½ cup oats"]) expect(writeItem("diet", readItem("diet", line))).toBe(line);
    expect(writeItem("workout", { name: "Push-up", sets: "", amount: "12" })).toBe("Push-up 12 reps");
    expect(writeItem("workout", { name: " ", sets: "3", amount: "10" })).toBe("");
  });
  it("offers only plans that read back whole and use the lists", () => {
    const [exercises, foods] = [exerciseList, foodList].map((l) => Object.values(l).flat().map(([n]) => n));
    expect(new Set(exercises).size).toBe(exercises.length);
    expect(new Set(foods).size).toBe(foods.length);
    for (const p of readyPlans) {
      expect(p.type === "workout" ? writeWeek(readWeek(p.content)) : writeDiet(readDiet(p.content)), p.name).toBe(p.content);
      const lines = p.type === "workout" ? readWeek(p.content).exercises.flat() : readDiet(p.content).meals.flat();
      for (const l of lines) expect(p.type === "workout" ? exercises : foods.concat("roti"), `${p.name}: ${l}`).toContain(readItem(p.type, l).name);
    }
    for (const [n, a] of Object.values(foodList).flat()) expect(readItem("diet", `${a} ${n}`)).toEqual({ name: n, sets: "", amount: a });
  });
});

describe("the trainer's dashboard", () => {
  const now = "2026-12-31";
  const client = (id: string, more: Partial<ClientRow> = {}) => ({ id, name: `${id} Rao`, phone: "+919800000000", plan_name: "Online, 3 months", status: "active", days_left: 40, ends_on: "2027-02-09", missed_last: false, ...more }) as ClientRow;
  const plan = (client_id: string, type: "workout" | "diet", starts_on = "2026-12-28") => ({ client_id, type, starts_on });
  const both = (id: string) => [plan(id, "workout"), plan(id, "diet")];
  const text = (rows: ReturnType<typeof toDo>) => rows.map((r) => `${r.name}: ${r.work.map((w) => w.text).join(", ")}`);
  it("gives each client one row with all their work, clients with work first", () => {
    const rows = toDo(
      [client("Asha"), client("Bala"), client("Chitra"), client("Dev"), client("Esha", { missed_last: true }), client("Farid", { missed_last: true, phone: null }), client("Gita", { days_left: 2, ends_on: "2027-01-02" }), client("Hari", { status: "ended", days_left: 0, ends_on: "2026-12-29" }), client("Indu", { status: "ended", days_left: 0, ends_on: "2026-12-01", missed_last: true }), client("Jaya", { status: "paused", missed_last: true }), client("Kiran", { missed_last: true })],
      [...both("Asha"), plan("Chitra", "workout"), plan("Dev", "workout", "2026-11-30"), plan("Dev", "diet"), ...["Esha", "Farid", "Gita", "Kiran"].flatMap(both)],
      [{ id: "c1", client_id: "Kiran" }], [{ check_in_id: "c2", client_id: "Gita" }, { check_in_id: "c3", client_id: "Asha" }], [{ client_id: "Asha", task: "call:c3" }], now,
    );
    expect(text(rows)).toEqual([
      "Kiran Rao: Review check-in, Ask for missed check-in", "Bala Rao: Write workout and diet plan", "Chitra Rao: Write diet plan", "Dev Rao: Write next workout plan",
      "Gita Rao: Call client, Discuss renewal, ends on 2 Jan", "Esha Rao: Ask for missed check-in", "Farid Rao: Ask for missed check-in", "Hari Rao: Discuss renewal, ended on 29 Dec", "Asha Rao: ", "Jaya Rao: ",
    ]);
    const links = (name: string) => rows.find((r) => r.id === name)!.work.map((w) => w.href);
    expect([links("Chitra"), links("Dev"), links("Farid")]).toEqual([["/trainer/plans?client=Chitra&view=diet"], ["/trainer/plans?client=Dev"], ["/trainer/clients/Farid"]]);
    expect(links("Gita")[0]).toBe("tel:+919800000000");
    expect(links("Esha")[0]).toMatch(/^https:\/\/wa\.me\/919800000000\?text=Hi%20Esha/);
  });
  it("shows marked work again when it is due again", () => {
    const missed = (day: string) => text(toDo([client("Esha", { missed_last: true })], both("Esha"), [], [], [{ client_id: "Esha", task: "missed:2026-12-28" }], day));
    expect([missed(now), missed("2027-01-04")]).toEqual([["Esha Rao: "], ["Esha Rao: Ask for missed check-in"]]);
  });
});
