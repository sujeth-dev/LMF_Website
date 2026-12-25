import type { Metadata } from "next";
import Link from "next/link";
import { Bars, ClientStatus, Top } from "@/components/portal-parts";
import { getAdminNumbers, getReport, getTrainers, type PaymentRow } from "@/lib/admin";
import { requireRole } from "@/lib/auth";
import { longDate, plural, rupees, share, shortDate, today } from "@/lib/format";
import { getClients, hasPlan, isEnding, must, portalDb } from "@/lib/portal";
import { monthName, PaymentStatus } from "./parts";

export const metadata: Metadata = { title: "Admin overview" };

export default async function Overview() {
  await requireRole("admin");
  const now = today();
  const [n, clients, trainers, report, latest] = await Promise.all([
    getAdminNumbers(), getClients(), getTrainers(), getReport(`${now.slice(0, 7)}-01`, now, null),
    must<PaymentRow[]>((await portalDb()).from("payment_list").select("*").order("at", { ascending: false }).limit(6)),
  ]);
  const asks = [["signup", "sign-up", "to approve"], ["plan_change", "plan change", ""], ["pause", "pause request", ""], ["refund", "refund request", ""]] as const;
  const waiting = asks.filter(([k]) => n.pending[k]);
  const todo = [
    { icon: "message", title: "New leads to contact", text: "Not called or messaged yet", count: n.new_leads, href: "/admin/leads", go: "Open leads" },
    { icon: "membership", title: "Payments due or failed", text: `${rupees(n.unpaid_inr)} to collect`, count: n.unpaid, href: "/admin/payments?show=open", go: "Send links" },
    { icon: "schedule", title: "Renewals this week", text: "Plans ending in the next 7 days", count: n.ending, href: "/admin/clients?show=ending", go: "See renewals" },
    { icon: "coach", title: "Clients without a trainer", text: "With a running plan", count: n.no_trainer, href: "/admin/trainers", go: "Assign" },
  ];
  const ending = clients.filter(isEnding).sort((a, b) => a.days_left - b.days_left);
  return (
    <>
      <Top small={`${longDate(now)} · Online coaching`} title="Overview." />
      {waiting.length > 0 && (
        <div className="alert card">
          <div className="items">{waiting.map(([k, one, rest]) => <div key={k}><b>{n.pending[k]}</b>{n.pending[k] === 1 ? one : `${one}s`} {rest}</div>)}</div>
          <Link className="pill red sm" href="/admin/pending">Review pending actions →</Link>
        </div>
      )}
      <div className="kgrid">
        <div className="kpi card"><small>Active clients</small><b>{n.active}</b><span>With a running plan</span></div>
        <div className="kpi card"><small>Revenue this month</small><b className="money">{rupees(n.revenue_month_inr)}</b><span>Refunds left out</span></div>
        <div className="kpi card"><small>New leads</small><b>{n.new_leads}</b><span>Not contacted yet</span></div>
        <div className="kpi card"><small>Expires in 7 days</small><b>{n.ending}</b><span>Plans to renew</span></div>
      </div>
      <div className="g g-73 mt">
        <section className="panel card">
          <h2 className="pl">Needs you today</h2>
          <div className="todo">
            {todo.map((t) => (
              <Link className="todo-r" href={t.href} key={t.title}>
                <span className="tile"><img src={`/brand/icons/white/${t.icon}.svg`} alt="" /></span><div><b>{t.title}</b><span>{t.text}</span></div><strong>{t.count}</strong><span className="go">{t.go} →</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="panel card"><h2 className="pl">Revenue <span className="plm">Last 6 months</span></h2><Bars label="Revenue by month" format={rupees} items={report.months.slice(-6).map((m) => ({ name: monthName(m.month), value: m.revenue }))} /></section>
      </div>
      <div className="g g2 mt">
        <section className="panel card">
          <div className="pl"><h2>Renewals this week</h2><Link href="/admin/clients?show=ending">All →</Link></div>
          {ending.length ? ending.slice(0, 5).map((c) => <Link className="prow" key={c.id} href={`/admin/clients?id=${c.id}`}><div><b>{c.name}</b><span>{c.plan_name} · {shortDate(c.ends_on!)}</span></div><ClientStatus client={c} /></Link>) : <p className="soft">No plans end in the next 7 days.</p>}
        </section>
        <section className="panel card">
          <div className="pl"><h2>Trainer load</h2><Link href="/admin/trainers">Trainers →</Link></div>
          {trainers.some((t) => t.active) ? (
            <div className="hb">{trainers.filter((t) => t.active).map((t) => {
              const count = clients.filter((c) => c.trainer_id === t.id && hasPlan(c)).length;
              return <div key={t.id}><span>{t.display_name}</span><b>{count} / {t.capacity}</b><div className="bar s"><i style={{ width: `${share(count, t.capacity)}%` }} /></div></div>;
            })}</div>
          ) : <p className="soft">No trainers yet. Add one on the Trainers page.</p>}
        </section>
      </div>
      <section className="panel card mt">
        <div className="pl"><h2>Latest payments</h2><Link href="/admin/payments">All payments →</Link></div>
        {latest.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Latest payments"><table className="tbl">
            <thead><tr><th>Client</th><th>Amount</th><th>When</th><th>Status</th></tr></thead>
            <tbody>{latest.map((p) => <tr key={p.id}><td><b>{p.name}</b><small>{p.plan_name}</small></td><td className="num">{rupees(p.amount_inr)}</td><td>{longDate(p.at)}</td><td><PaymentStatus payment={p} /></td></tr>)}</tbody>
          </table></div>
        ) : <p className="soft">No payments yet.</p>}
        {n.clients > n.active && <p className="note2">{plural(n.clients - n.active, "client")} paused.</p>}
      </section>
    </>
  );
}
