import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Tabs, Top } from "@/components/portal-parts";
import { getAdminNumbers, getOnlinePlans, type PaymentRow } from "@/lib/admin";
import { refundPayment } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { longDate, plural, rupees } from "@/lib/format";
import { getClients, must, portalDb } from "@/lib/portal";
import { LinkForm, PaymentStatus } from "../parts";

export const metadata: Metadata = { title: "Payments" };

const size = 50;
const tabs = { all: "All", paid: "Paid", open: "Due or failed", refunded: "Refunded" };

export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin");
  const { show = "all", q = "", page = "1", client } = await searchParams;
  const at = Math.max(1, Math.floor(Number(page)) || 1);
  let query = (await portalDb()).from("payment_list").select("*").order("at", { ascending: false }).order("id").range((at - 1) * size, at * size);
  if (show === "paid" || show === "refunded") query = query.eq("status", show);
  if (show === "open") query = query.eq("open", true);
  if (q.trim()) query = query.ilike("search", `%${q.trim().toLowerCase().replace(/[%_\\]/g, "\\$&")}%`);
  const [rows, n, clients, plans] = await Promise.all([must<PaymentRow[]>(query), getAdminNumbers(), getClients(), getOnlinePlans()]);
  const url = (change: Record<string, string>) => `/admin/payments?${new URLSearchParams(Object.entries({ show, q, ...change }).filter(([, v]) => v))}`;
  const chosen = clients.find((c) => c.id === client);
  return (
    <>
      <Top small="Online payments" title="Payments."><a className="pill sm" href="/admin/reports/export?kind=payments">Export</a></Top>
      <div className="kgrid">
        <div className="kpi card"><small>Collected this month</small><b className="money">{rupees(n.revenue_month_inr)}</b><span>Refunds left out</span></div>
        <div className="kpi card"><small>Due or failed</small><b className="money">{rupees(n.unpaid_inr)}</b><span>{plural(n.unpaid, "payment")} to collect</span></div>
        <div className="kpi card"><small>Refund requests</small><b>{n.pending.refund ?? 0}</b><span><Link href="/admin/pending">See pending actions</Link></span></div>
      </div>
      <details className="panel card addbox mt" id="link" open={!!client}>
        <summary>Send a payment link</summary>
        <LinkForm {...(chosen ? { client: chosen } : { clients })} plans={plans} plan={chosen?.plan_id} />
      </details>
      <div className="tools">
        <form className="search" role="search">{show !== "all" && <input type="hidden" name="show" value={show} />}<img src="/brand/icons/white/search.svg" alt="" /><input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by name, phone, plan or payment number" aria-label="Search payments" /></form>
        <Tabs label="Status" items={Object.entries(tabs).map(([k, text]) => ({ href: url({ show: k }), text, on: k === show }))} />
      </div>
      <section className="panel card">
        {rows.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Payments"><table className="tbl">
            <thead><tr><th>Client</th><th>Amount</th><th>Date</th><th>Status</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>{rows.slice(0, size).map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><small>{p.plan_name}{p.kind !== "new" ? ` · ${p.kind}` : ""}</small></td><td className="num">{rupees(p.amount_inr)}</td><td className="nowrap">{longDate(p.at)}</td>
                <td><PaymentStatus payment={p} />{!p.open && (p.status === "due" || p.status === "failed") && <small>Settled by a later payment or attempt</small>}</td>
                <td><div className="racts">
                  {(p.status === "paid" || p.status === "refunded") && <a className="pill sm" href={`/files/receipt/${p.id}`}>Receipt<span className="sr"> for {p.name}</span></a>}
                  {p.status === "paid" && <ActionForm action={refundPayment.bind(null, p.id)} confirm={`Refund ${rupees(p.amount_inr)} to ${p.name}? This cannot be undone.`}><button className="danger">Refund<span className="sr"> {p.name}</span></button></ActionForm>}
                  {p.open && (p.client_id ? <Link className="pill sm" href={`/admin/payments?client=${p.client_id}#link`}>Send link</Link> : <a className="pill sm" href={`tel:${p.phone}`}>Call</a>)}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="soft">No payments match this.</p>}
        {(at > 1 || rows.length > size) && <div className="pager"><span>Page {at}</span><div>{at > 1 && <Link className="pill sm" href={url({ page: String(at - 1) })}>Back</Link>}{rows.length > size && <Link className="pill sm" href={url({ page: String(at + 1) })}>Next</Link>}</div></div>}
      </section>
    </>
  );
}
