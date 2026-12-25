import type { Metadata } from "next";
import { Bars, Tabs, Top } from "@/components/portal-parts";
import { getReport, getTrainers } from "@/lib/admin";
import { requireRole } from "@/lib/auth";
import { kg, longDate, percent, rupees, share, today } from "@/lib/format";
import { ranges, reportRange, type RangeKey } from "@/lib/report-range";
import { monthName } from "../parts";

export const metadata: Metadata = { title: "Reports" };

const Rate = ({ part, whole, name }: { part: number; whole: number; name: string }) =>
  whole ? <div className="rbar" title={`${name}: ${part} of ${whole}`}><div className="bar s"><i style={{ width: `${share(part, whole)}%` }} /></div><b>{percent(part, whole)}</b></div> : <span className="muted">–</span>;

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin");
  const params = await searchParams;
  const { key, from, to } = reportRange(params, today());
  const trainers = await getTrainers();
  const trainer = trainers.find((t) => t.id === params.trainer);
  const r = await getReport(from, to, trainer?.id ?? null);
  const query = (change: Record<string, string>) => new URLSearchParams(Object.entries({ range: key, ...(key === "custom" && { from, to }), trainer: trainer?.id ?? "", ...change }).filter(([, v]) => v)).toString();
  const dates = `${longDate(from)} to ${longDate(to)}`;
  return (
    <>
      <Top small={`${dates}${trainer ? ` · ${trainer.display_name}` : ""}`} title="Reports."><a className="pill sm" href={`/admin/reports/export?format=xlsx&${query({})}`}>Excel</a><a className="pill sm" href={`/admin/reports/export?format=pdf&${query({})}`}>PDF</a></Top>
      <div className="tools"><Tabs label="Dates" items={(Object.keys(ranges) as RangeKey[]).map((k) => ({ href: `/admin/reports?${query({ range: k, from: k === "custom" ? from : "", to: k === "custom" ? to : "" })}`, text: ranges[k], on: k === key }))} /></div>
      <form className="tools">
        <input type="hidden" name="range" value={key} />
        {key === "custom" && <><label className="inl">From <input className="inp sm" type="date" name="from" defaultValue={from} max={to} required /></label><label className="inl">To <input className="inp sm" type="date" name="to" defaultValue={to} required /></label></>}
        <select className="inp sm" name="trainer" defaultValue={trainer?.id ?? ""} aria-label="Trainer"><option value="">All trainers</option>{trainers.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select>
        <button className="pill sm">Show</button>
      </form>
      <h2 className="sh">Business <span>{dates}</span></h2>
      <div className="kgrid k5">
        <div className="kpi card"><small>Revenue</small><b className="money">{rupees(r.revenue)}</b><span>{r.refunded ? `${rupees(r.refunded)} refunded` : "No refunds"}</span></div>
        <div className="kpi card"><small>New clients</small><b>{r.new_clients}</b><span>First plan bought</span></div>
        <div className="kpi card"><small>Renewals</small><b>{r.renewals}</b><span>Bought again</span></div>
        <div className="kpi card"><small>Cancellations</small><b>{r.cancellations}</b><span>Plans ended early</span></div>
        <div className="kpi card"><small>Lead to client</small><b>{percent(r.leads_joined, r.leads)}</b><span>{trainer ? "All leads, not by trainer" : `${r.leads_joined} of ${r.leads} leads`}</span></div>
      </div>
      <section className="panel card mt"><h3 className="pl">Revenue by month <span className="plm">12 months to {longDate(to)}</span></h3><Bars label="Revenue by month" format={rupees} items={r.months.map((m) => ({ name: monthName(m.month), value: m.revenue }))} /></section>
      <h2 className="sh">Plans <span>Which sell and which renew</span></h2>
      <section className="panel card">
        {r.plans.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Plans"><table className="tbl">
            <thead><tr><th>Plan</th><th>Clients now</th><th>Sold</th><th>Revenue</th><th>Renewal rate</th></tr></thead>
            <tbody>{r.plans.map((p) => <tr key={p.name}><td><b>{p.name}</b></td><td>{p.clients}</td><td>{p.sold}</td><td className="num">{rupees(p.revenue)}</td><td><Rate part={p.renewed} whole={p.finished} name={p.name} /></td></tr>)}</tbody>
          </table></div>
        ) : <p className="soft">No plans sold yet.</p>}
      </section>
      <h2 className="sh">Trainer performance <span>Admin only. Trainers do not see this</span></h2>
      <section className="panel card">
        {r.trainers.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Trainer performance"><table className="tbl">
            <thead><tr><th>Trainer</th><th>Clients now</th><th>Renewal rate</th><th>Check-ins sent</th><th>Average weight change</th></tr></thead>
            <tbody>{r.trainers.map((t) => <tr key={t.id}><td><b>{t.name}</b></td><td>{t.clients}</td><td><Rate part={t.renewed} whole={t.finished} name={t.name} /></td><td><Rate part={t.weeks_done} whole={t.weeks_due} name={t.name} /></td><td>{t.avg_weight_lost === null ? <span className="muted">–</span> : `${kg(Math.abs(t.avg_weight_lost))} ${t.avg_weight_lost >= 0 ? "down" : "up"}`}</td></tr>)}</tbody>
          </table></div>
        ) : <p className="soft">No trainers yet.</p>}
        <p className="note2">Renewal rate: of the plans that ended in these dates, how many clients bought again. Check-ins: full weeks in these dates. Client ratings are left out until LMF decides how to collect them.</p>
      </section>
    </>
  );
}
