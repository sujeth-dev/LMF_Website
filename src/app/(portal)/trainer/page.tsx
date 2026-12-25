import type { Metadata } from "next";
import Link from "next/link";
import { ClientStatus, Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { longDate, plural, share, today } from "@/lib/format";
import { getClients, getNumbers, hasPlan, isEnding, type ClientRow } from "@/lib/portal";

export const metadata: Metadata = { title: "Trainer dashboard" };

const List = ({ clients, empty }: { clients: ClientRow[]; empty: string }) =>
  clients.length ? <>{clients.slice(0, 8).map((c) => <Link className="prow" key={c.id} href={`/trainer/clients/${c.id}`}><div><b>{c.name}</b><span>{c.plan_name}</span></div><ClientStatus client={c} /></Link>)}</> : <p className="soft">{empty}</p>;

export default async function TrainerDashboard() {
  await requireRole("trainer");
  const [n, clients] = await Promise.all([getNumbers(), getClients()]);
  const programs = new Map<string, number>();
  for (const c of clients.filter(hasPlan)) programs.set(c.plan_name!.split(",")[0], (programs.get(c.plan_name!.split(",")[0]) ?? 0) + 1);
  return (
    <>
      <Top small={longDate(today())} title="Dashboard."><Link className="pill red sm" href="/trainer/clients">View my clients</Link></Top>
      <div className="kgrid">
        <Link className="kpi card" href="/trainer/clients?show=active"><small>Active clients</small><b>{n.active}</b><span>With a running plan</span></Link>
        <Link className="kpi card" href="/trainer/check-ins"><small>Check-ins to review</small><b>{n.to_review}</b><span>Waiting for you</span></Link>
        <Link className="kpi card" href="/trainer/clients?show=ending"><small>Plans ending this week</small><b>{n.ending}</b><span>In the next 7 days</span></Link>
        <Link className="kpi card" href="/trainer/clients?show=missed"><small>Missed check-ins</small><b>{n.missed}</b><span>Nothing sent last week</span></Link>
      </div>
      <div className="g g3 mt">
        <section className="panel card"><h2 className="pl">Plans ending this week</h2><List clients={clients.filter(isEnding)} empty="No plans end in the next 7 days." /></section>
        <section className="panel card"><h2 className="pl">Missed last week</h2><List clients={clients.filter((c) => c.status === "active" && c.missed_last)} empty="Everyone checked in." /></section>
        <section className="panel card">
          <h2 className="pl">Clients by program</h2>
          {programs.size ? <div className="hb">{[...programs].sort((a, b) => b[1] - a[1]).map(([name, count]) => <div key={name}><span>{name}</span><b>{count}</b><div className="bar s"><i style={{ width: `${share(count, n.clients)}%` }} /></div></div>)}</div> : <p className="soft">LMF has not assigned you a client yet.</p>}
          {n.clients > 0 && <p className="note2">{plural(n.clients, "client")} in total.</p>}
        </section>
      </div>
    </>
  );
}
