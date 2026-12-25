import type { Metadata } from "next";
import Link from "next/link";
import { Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { addDays, percent, share, shortDate, today, weekOf, weightChange } from "@/lib/format";
import { getClients, getNumbers, hasPlan } from "@/lib/portal";

export const metadata: Metadata = { title: "Attendance and analytics" };

export default async function Attendance() {
  await requireRole("trainer");
  const [n, all] = await Promise.all([getNumbers(), getClients()]);
  const clients = all.filter(hasPlan);
  const week = weekOf(today());
  return (
    <>
      <Top small={`Weekly check-ins, ${shortDate(addDays(week, -28))} to ${shortDate(addDays(week, -1))}`} title="Attendance." />
      <div className="kgrid">
        <div className="kpi card"><small>My clients</small><b>{n.clients}</b><span>{n.active} active</span></div>
        <div className="kpi card"><small>Check-ins sent</small><b>{percent(n.weeks_done, n.weeks_due)}</b><span>{n.weeks_done} of {n.weeks_due} due</span></div>
        <div className="kpi card"><small>Missed last week</small><b>{n.missed}</b><span>Active clients</span></div>
        <div className="kpi card"><small>Renewals this month</small><b>{n.renewals_month}</b><span>My clients who bought again</span></div>
      </div>
      <section className="panel card mt">
        <h2 className="pl">Check-ins by client</h2>
        {clients.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Check-ins by client">
            <table className="tbl">
              <thead><tr><th>Client</th><th>Last 4 weeks</th><th>Last week</th><th>Weight change</th></tr></thead>
              <tbody>{[...clients].sort((a, b) => share(a.weeks_done, a.weeks_due || 1) - share(b.weeks_done, b.weeks_due || 1)).map((c) => (
                <tr key={c.id}>
                  <td><b><Link href={`/trainer/clients/${c.id}`}>{c.name}</Link></b><small>{c.plan_name}</small></td>
                  <td>{c.weeks_due ? <div className="rbar"><div className="bar s"><i style={{ width: `${share(c.weeks_done, c.weeks_due)}%` }} /></div><b>{c.weeks_done} of {c.weeks_due}</b></div> : <span className="muted">No full week yet</span>}</td>
                  <td>{c.missed_last ? <span className="st warn">Missed</span> : c.last_check_in && c.last_check_in >= addDays(week, -7) ? <span className="st on">Sent</span> : "–"}</td>
                  <td>{weightChange(c.weight_lost)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="soft">You have no clients with a running plan.</p>}
        <p className="note2">Counts full weeks, Monday to Sunday, while the plan was running. Paused weeks do not count.</p>
      </section>
    </>
  );
}
