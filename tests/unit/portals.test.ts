import { describe, expect, it } from "vitest";
import { clientTables, reportTables, toSheets } from "../../src/lib/export";
import { fileKind, typeOf } from "../../src/lib/file-kind";
import { addDays, percent, weekOf, weightChange } from "../../src/lib/format";
import { makePdf, printable } from "../../src/lib/pdf";
import { reportRange } from "../../src/lib/report-range";
import { readWeek, writeWeek } from "../../src/lib/week-plan";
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
    const week = { days: ["Squat: heavy", "", "Bench", "", "", "", "Walk"], notes: "Warm up first.\n\nMon: is not a day line here" };
    expect(readWeek(writeWeek(week))).toEqual(week);
    expect(readWeek("Just notes")).toEqual({ days: Array(7).fill(""), notes: "Just notes" });
    expect(writeWeek({ days: Array(7).fill(" "), notes: " " })).toBe("");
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
});
