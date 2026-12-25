import writeXlsxFile from "write-excel-file/node";
import { getReport, getTrainers, type PaymentRow } from "@/lib/admin";
import { getViewer } from "@/lib/auth";
import { longDate, today } from "@/lib/format";
import { makePdf } from "@/lib/pdf";
import { getClients, must, portalDb } from "@/lib/portal";
import { reportRange } from "@/lib/report-range";
import { clientTables, paymentTables, reportTables, toSheets, type Table } from "@/lib/export";

const send = (body: Uint8Array, name: string, type: string) =>
  new Response(body as BodyInit, { headers: { "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store" } });

/** Excel and PDF downloads. Admins only, and the database checks it again. */
export async function GET(request: Request) {
  if ((await getViewer())?.role !== "admin") return new Response("Not found", { status: 404 });
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const now = today();
  let name = `lmf-${params.kind}-${now}`;
  let tables: Table[];
  let lines: string[] = [];
  if (params.kind === "clients") tables = clientTables(await getClients());
  else if (params.kind === "payments") {
    const db = await portalDb();
    const rows: PaymentRow[] = [];
    for (let from = 0; from === rows.length; from += 1000) rows.push(...(await must<PaymentRow[]>(db.from("payment_list").select("*").order("at", { ascending: false }).order("id").range(from, from + 999))));
    tables = paymentTables(rows);
  } else {
    const { from, to } = reportRange(params, now);
    const trainer = (await getTrainers()).find((t) => t.id === params.trainer);
    tables = reportTables(await getReport(from, to, trainer?.id ?? null));
    lines = [`${longDate(from)} to ${longDate(to)}`, trainer ? `Trainer: ${trainer.display_name}` : "All trainers", `Made on ${longDate(now)}`];
    name = `lmf-report-${from}-to-${to}`;
    if (params.format === "pdf") return send(await makePdf("LMF report", lines, tables.map((t) => ({ ...t, rows: t.rows.map((r) => r.map((c, i) => (t.money?.includes(i) && typeof c === "number" ? `INR ${c.toLocaleString("en-IN")}` : (c ?? "-")))) }))), `${name}.pdf`, "application/pdf");
  }
  return send(await writeXlsxFile(toSheets(tables, lines)).toBuffer(), `${name}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
