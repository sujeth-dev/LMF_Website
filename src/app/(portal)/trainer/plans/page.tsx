import type { Metadata } from "next";
import Link from "next/link";
import { PlanEditor, type OtherPlan } from "@/components/plan-editor";
import { Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { shortDate, today } from "@/lib/format";
import { getClient, getClients, getWorkoutPlans, must, portalDb } from "@/lib/portal";
import { savePlan } from "@/lib/trainer-actions";
import { planWeek, planWeeks, readDiet, readWeek, writeDiet, writeWeek } from "@/lib/week-plan";

export const metadata: Metadata = { title: "Workout and diet plans" };

export default async function Plans({ searchParams }: { searchParams: Promise<{ client?: string; view?: string }> }) {
  await requireRole("trainer");
  const { client: id, view } = await searchParams;
  const client = id ? await getClient(id) : null;
  if (client) {
    const db = await portalDb();
    const [plans, clients, written, { data: profile }, templates] = await Promise.all([
      getWorkoutPlans(client.id), getClients(),
      must(db.from("workout_plans").select("client_id,type,content").neq("client_id", client.id).neq("content", "")),
      db.from("client_profiles").select("goal,injuries").eq("user_id", client.id).limit(1).maybeSingle(),
      must(db.from("plan_templates").select("id,type,name,content").order("name")),
    ]);
    // Notes are often about one person, so they are not offered to copy.
    const others = clients.flatMap((c) => written.filter((p) => p.client_id === c.id).map((p) => {
      const type = p.type as OtherPlan["type"];
      return { id: c.id, name: c.name, type, content: type === "workout" ? writeWeek({ ...readWeek(p.content), notes: "" }) : writeDiet({ ...readDiet(p.content), notes: "" }) };
    })).filter((o) => o.content);
    return (
      <>
        <Top small={<><Link href="/trainer/plans">Plans</Link> / {client.name}</>} title="Edit plans."><Link className="pill sm" href={`/trainer/clients/${client.id}`}>View client</Link></Top>
        {profile && <p className="plfor"><b>Goal:</b> {profile.goal}<br /><b>Injuries or health conditions:</b> {profile.injuries}</p>}
        <PlanEditor
          key={client.id} plans={plans} mine={templates.map((t) => ({ ...t, type: t.type as OtherPlan["type"], about: "" }))} others={others} first={client.name.split(" ")[0]} now={today()} view={view === "diet" ? "diet" : "workout"}
          actions={{ workout: savePlan.bind(null, client.id, "workout"), diet: savePlan.bind(null, client.id, "diet") }}
        />
      </>
    );
  }
  const [clients, plans] = await Promise.all([getClients(), must((await portalDb()).from("workout_plans").select("client_id,type,updated_at,starts_on"))]);
  const age = (c: string) => { const p = plans.find((x) => x.client_id === c && x.type === "workout"); return p ? planWeek(p.starts_on, today()) : 0; };
  // Clients still waiting for a plan come first, then plans that have run their four weeks.
  const rank = (c: string) => (plans.filter((p) => p.client_id === c).length < 2 ? 0 : age(c) > planWeeks ? 1 : 2);
  // Each cell says where that plan stands and opens it.
  const cell = (c: { id: string; name: string }, type: "workout" | "diet") => {
    const plan = plans.find((p) => p.client_id === c.id && p.type === type);
    const due = type === "workout" && age(c.id) > planWeeks;
    return (
      <div className="plcell">
        <Link className={`pill sm ${!plan || due ? "red" : ""}`} href={`/trainer/plans?client=${c.id}${type === "diet" ? "&view=diet" : ""}`}>{!plan ? "Write plan" : due ? "New plan due" : "Edit"}<span className="sr">, {type} plan for {c.name}</span></Link>
        {plan && !due && <span>{type === "workout" ? `Week ${age(c.id)} of ${planWeeks}` : `Updated ${shortDate(plan.updated_at)}`}</span>}
      </div>
    );
  };
  return (
    <>
      <Top small={`A workout plan runs ${planWeeks} weeks. Clients who need a new one come first`} title="Plans." />
      <section className="panel card">
        {clients.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Plans">
            <table className="tbl pltbl">
              <thead><tr><th>Client</th><th>Workout plan</th><th>Diet plan</th></tr></thead>
              <tbody>{[...clients].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => (
                <tr key={c.id}><td><b>{c.name}</b><small>{c.plan_name}</small></td><td>{cell(c, "workout")}</td><td>{cell(c, "diet")}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="soft">LMF has not assigned you a client yet.</p>}
      </section>
    </>
  );
}
