import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Avatar, ClientStatus, Tabs, Top } from "@/components/portal-parts";
import { getOnlinePlans, getTrainers } from "@/lib/admin";
import { addClient, assignTrainer, endPlan, extendPlan, pausePlan, resumePlan, setActive } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { kg, longDate, plural, shortDate, whatsappUrl } from "@/lib/format";
import { getClients, getWorkoutPlans, hasPlan, isEnding, type ClientRow } from "@/lib/portal";
import { LinkForm } from "../parts";

export const metadata: Metadata = { title: "Clients" };

const views: Record<string, { text: string; is: (c: ClientRow) => boolean }> = {
  all: { text: "All", is: () => true },
  active: { text: "Active", is: (c) => c.status === "active" },
  ending: { text: "Ending", is: isEnding },
  paused: { text: "Paused", is: (c) => c.status === "paused" },
  waiting: { text: "No plan", is: (c) => c.status === "no_plan" },
  ended: { text: "Ended", is: (c) => c.status === "ended" || c.status === "inactive" },
};
const size = 50;

async function Panel({ client: c }: { client: ClientRow }) {
  const [trainers, plans, files] = await Promise.all([getTrainers(), getOnlinePlans(), getWorkoutPlans(c.id)]);
  const chat = whatsappUrl(c.phone ?? undefined, `Hi ${c.name.split(" ")[0]}, this is LMF.`);
  const running = hasPlan(c);
  return (
    <aside className="panel card cprof" id="client" aria-label={c.name}>
      <div className="who"><Avatar name={c.name} large /><div><h2 className="nm">{c.name}</h2><span className="wrapany">{c.phone}<br />{c.email}</span></div></div>
      <div className="cst">{c.plan_name ?? "No plan yet"} <ClientStatus client={c} /></div>
      <div className="kv two">
        <div><small>Valid until</small><b>{c.ends_on ? longDate(c.ends_on) : "–"}</b></div><div><small>Days left</small><b>{c.days_left}</b></div>
        <div><small>Weight</small><b>{c.start_weight === null ? "–" : `${c.start_weight} → ${kg(c.latest_weight ?? c.start_weight)}`}</b></div><div><small>Check-ins sent</small><b>{c.weeks_due ? `${c.weeks_done} of ${c.weeks_due}` : "–"}</b></div>
        {c.paused_until && <div><small>Paused until</small><b>{longDate(c.paused_until)}</b></div>}
        <div><small>Workout / diet plan</small><b>{files.workout ? "Yes" : "No"} / {files.diet ? "Yes" : "No"}</b></div>
      </div>
      {running && (
        <ActionForm action={assignTrainer.bind(null, c.id)} className="stack" label="Trainer" key={c.trainer_id}>
          <div className="fld"><label htmlFor="trainer">Trainer</label><select className="inp" id="trainer" name="trainer" defaultValue={c.trainer_id ?? ""}><option value="">Not assigned</option>{trainers.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select></div>
          <button className="pill sm">Save trainer</button>
        </ActionForm>
      )}
      <div className="folds">
        {c.status !== "inactive" && <details><summary>{running ? "Send a renewal link" : "Send a payment link"}</summary><LinkForm client={c} plans={plans} plan={c.plan_id} id="p" /></details>}
        {running && <details><summary>Extend the plan</summary><ActionForm action={extendPlan.bind(null, c.id)} className="stack" label="Extend the plan"><div className="fld"><label htmlFor="ext">Days to add</label><input className="inp" id="ext" name="days" type="number" min={1} max={90} required /></div><button className="pill sm">Extend</button></ActionForm></details>}
        {c.status === "active" && <details><summary>Pause the plan</summary><ActionForm action={pausePlan.bind(null, c.id)} className="stack" label="Pause the plan"><div className="fld"><label htmlFor="pau">Days to pause, from today</label><input className="inp" id="pau" name="days" type="number" min={1} max={90} required /></div><button className="pill sm">Pause</button></ActionForm></details>}
      </div>
      <div className="la">
        {c.status === "paused" && <ActionForm action={resumePlan.bind(null, c.id)}><button className="pill sm">Resume now</button></ActionForm>}
        {chat && <a className="pill sm" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>}
        <Link className="pill sm" href={`/admin/payments?q=${encodeURIComponent(c.phone ?? c.name)}`}>Payments</Link>
      </div>
      <div className="crow">
        {running && <ActionForm action={endPlan.bind(null, c.id)} confirm={`End ${c.name}'s plan today? Their paid time stops. A refund is recorded separately.`}><button className="danger">End plan</button></ActionForm>}
        {c.status === "inactive"
          ? <ActionForm action={setActive.bind(null, c.id, true)}><button className="pill sm">Reactivate</button></ActionForm>
          : <ActionForm action={setActive.bind(null, c.id, false)} confirm={`Deactivate ${c.name}? Their plan ends today and they cannot log in.`}><button className="danger">Deactivate client</button></ActionForm>}
      </div>
    </aside>
  );
}

export default async function Clients({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin");
  const { show = "all", q = "", plan = "", trainer = "", id, page = "1" } = await searchParams;
  const [all, trainers] = await Promise.all([getClients(), getTrainers()]);
  const view = views[show] ? show : "all";
  const programs = [...new Set(all.map((c) => c.plan_name?.split(",")[0]).filter((x): x is string => !!x))].sort();
  const match = all.filter((c) => c.search.includes(q.trim().toLowerCase()) && (!plan || c.plan_name?.startsWith(plan)) && (!trainer || (trainer === "none" ? hasPlan(c) && !c.trainer_id : c.trainer_id === trainer)));
  const rows = match.filter(views[view].is);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(pages, Math.max(1, Number(page) || 1));
  const open = all.find((c) => c.id === id);
  const url = (change: Record<string, string>) => `/admin/clients?${new URLSearchParams(Object.entries({ show: view, q, plan, trainer, ...change }).filter(([, v]) => v))}`;
  return (
    <>
      <Top small={plural(all.filter((c) => c.status === "active").length, "active client")} title="Clients."><a className="pill sm" href="/admin/reports/export?kind=clients">Export</a></Top>
      <details className="panel card addbox">
        <summary>Add a client</summary>
        <ActionForm action={addClient} className="stack" label="Add a client">
          <div className="g g3"><div className="fld"><label htmlFor="n-name">Name</label><input className="inp" id="n-name" name="name" required /></div><div className="fld"><label htmlFor="n-email">Email</label><input className="inp" id="n-email" name="email" type="email" required /></div><div className="fld"><label htmlFor="n-phone">Phone</label><input className="inp" id="n-phone" name="phone" type="tel" required /></div></div>
          <button className="pill red sm">Add client</button>
        </ActionForm>
      </details>
      <form className="tools" role="search">
        {view !== "all" && <input type="hidden" name="show" value={view} />}
        <div className="search"><img src="/brand/icons/white/search.svg" alt="" /><input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by name, phone or email" aria-label="Search clients" /></div>
        <select className="inp sm" name="plan" defaultValue={plan} aria-label="Program"><option value="">All programs</option>{programs.map((p) => <option key={p}>{p}</option>)}</select>
        <select className="inp sm" name="trainer" defaultValue={trainer} aria-label="Trainer"><option value="">All trainers</option><option value="none">Not assigned</option>{trainers.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}</select>
        <button className="pill sm">Filter</button>
      </form>
      <div className="subbar"><Tabs label="Status" items={Object.entries(views).map(([k, v]) => ({ href: url({ show: k }), text: `${v.text} ${match.filter(v.is).length}`, on: k === view }))} /></div>
      <div className={open ? "g split" : ""}>
        <section className="panel card">
          {rows.length ? (
            <div className="tblwrap" tabIndex={0} role="region" aria-label="Clients"><table className="tbl">
              <thead><tr><th>Client</th><th>Plan</th><th>Trainer</th><th>Valid until</th><th>Last check-in</th><th>Status</th></tr></thead>
              <tbody>{rows.slice((at - 1) * size, at * size).map((c) => (
                <tr key={c.id} className={c.id === id ? "sel" : ""}>
                  <td><b><Link href={`${url({ id: c.id, page: String(at) })}#client`}>{c.name}</Link></b><small>{c.phone ?? c.email}</small></td><td>{c.plan_name ?? "–"}</td><td>{c.trainer_name ?? <span className="muted">{hasPlan(c) ? "Not assigned" : "–"}</span>}</td>
                  <td className="nowrap">{c.ends_on ? longDate(c.ends_on) : "–"}</td><td className="nowrap">{c.last_check_in ? `Week of ${shortDate(c.last_check_in)}` : "–"}</td><td><ClientStatus client={c} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="soft">{all.length ? "No client matches this." : "No clients yet. They appear here after they buy a plan or you add them."}</p>}
          {pages > 1 && <div className="pager"><span>Page {at} of {pages}</span><div>{at > 1 && <Link className="pill sm" href={url({ page: String(at - 1) })}>Back</Link>}{at < pages && <Link className="pill sm" href={url({ page: String(at + 1) })}>Next</Link>}</div></div>}
        </section>
        {open && <Panel client={open} key={open.id} />}
      </div>
    </>
  );
}
