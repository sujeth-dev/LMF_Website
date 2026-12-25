import type { PaymentRow, Report } from "./admin";
import { longDate, percent } from "./format";
import type { ClientRow } from "./portal";

type Cell = string | number | null;
/** `money` lists the columns that hold rupees. */
export type Table = { title: string; head: string[]; rows: Cell[][]; money?: number[] };

export const reportTables = (r: Report): Table[] => [
  { title: "Business", head: ["Figure", "Value"], rows: [
    ["Revenue in rupees", r.revenue], ["Refunded in rupees", r.refunded], ["New clients", r.new_clients], ["Renewals", r.renewals],
    ["Cancellations", r.cancellations], ["Leads", r.leads], ["Leads who joined", r.leads_joined], ["Lead to client", percent(r.leads_joined, r.leads)],
  ] },
  { title: "Revenue by month", head: ["Month", "Revenue"], rows: r.months.map((m) => [m.month, m.revenue]), money: [1] },
  { title: "Plans", head: ["Plan", "Clients now", "Sold", "Revenue", "Ended", "Renewed", "Renewal rate"], rows: r.plans.map((p) => [p.name, p.clients, p.sold, p.revenue, p.finished, p.renewed, percent(p.renewed, p.finished)]), money: [3] },
  { title: "Trainers", head: ["Trainer", "Clients now", "Ended", "Renewed", "Renewal rate", "Check-ins due", "Sent", "Avg kg lost"], rows: r.trainers.map((t) => [t.name, t.clients, t.finished, t.renewed, percent(t.renewed, t.finished), t.weeks_due, t.weeks_done, t.avg_weight_lost]) },
];
export const clientTables = (rows: ClientRow[]): Table[] => [{
  title: "Clients", head: ["Name", "Phone", "Email", "Plan", "Trainer", "Starts", "Ends", "Days left", "Status"],
  rows: rows.map((c) => [c.name, c.phone, c.email, c.plan_name, c.trainer_name, c.starts_on && longDate(c.starts_on), c.ends_on && longDate(c.ends_on), c.days_left, c.status.replace("_", " ")]),
}];
export const paymentTables = (rows: PaymentRow[]): Table[] => [{
  title: "Payments", head: ["Date", "Client", "Phone", "Plan", "Amount", "Status", "Payment number"], money: [4],
  rows: rows.map((p) => [longDate(p.at), p.name, p.phone, p.plan_name, p.amount_inr, p.status, p.provider_payment_id]),
}];

/** One sheet per table. Text is always stored as text, so a name can never run as a formula. */
export const toSheets = (tables: Table[], lines: string[] = []) => tables.map((t) => ({
  sheet: t.title,
  columns: t.head.map((_, i) => ({ width: i ? 18 : 28 })),
  data: [
    ...lines.map((l) => [{ value: l, type: String }]),
    t.head.map((h) => ({ value: h, type: String, fontWeight: "bold" as const })),
    ...t.rows.map((r) => r.map((c, i) => (c === null ? null : typeof c === "number" ? { value: c, type: Number, ...(t.money?.includes(i) && { format: "#,##0" }) } : { value: c, type: String }))),
  ],
}));
