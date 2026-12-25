import { addDays, daysBetween } from "./format";

export const ranges = { "30": "Last 30 days", quarter: "This quarter", year: "This year", custom: "Custom" } as const;
export type RangeKey = keyof typeof ranges;
const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && addDays(v, 0) === v;

/** The dates a report covers, both included. Bad or reversed custom dates fall back to 30 days. */
export function reportRange(params: { range?: string; from?: string; to?: string }, now: string): { key: RangeKey; from: string; to: string } {
  const month = Number(now.slice(5, 7));
  if (params.range === "quarter") return { key: "quarter", from: `${now.slice(0, 5)}${String(month - ((month - 1) % 3)).padStart(2, "0")}-01`, to: now };
  if (params.range === "year") return { key: "year", from: `${now.slice(0, 4)}-01-01`, to: now };
  if (params.range === "custom" && isDate(params.from) && isDate(params.to) && params.from <= params.to && daysBetween(params.from, params.to) <= 1100)
    return { key: "custom", from: params.from, to: params.to };
  return { key: params.range === "custom" ? "custom" : "30", from: addDays(now, -29), to: now };
}
