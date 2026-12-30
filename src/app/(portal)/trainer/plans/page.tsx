import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ClientStatus, PlanFile, Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { longDate, shortDate, today } from "@/lib/format";
import { getClient, getClients, getWorkoutPlans, must, portalDb, type WorkoutPlan } from "@/lib/portal";
import { savePlan } from "@/lib/trainer-actions";
import { dayNames, meals, planWeek, planWeeks, readDiet, readWeek } from "@/lib/week-plan";

export const metadata: Metadata = { title: "Workout and diet plans" };

function FileField({ type, plan }: { type: string; plan: WorkoutPlan | null }) {
  return (
    <div className="fld">
      <label htmlFor={`${type}-file`}>{plan?.file_path ? "Replace the file" : "Or add a file"}</label>
      <input className="inp file" id={`${type}-file`} name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" />
      <p className="note2">PDF or picture, up to 4 MB.</p>
      {plan?.file_path && <div className="btnrow" style={{ justifyContent: "flex-start" }}><PlanFile plan={plan} /><label className="check"><input type="checkbox" name="remove_file" value="yes" />Remove the file</label></div>}
    </div>
  );
}

export default async function Plans({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireRole("trainer");
  const { client: id } = await searchParams;
  const client = id ? await getClient(id) : null;
  if (client) {
    const { workout, diet } = await getWorkoutPlans(client.id);
    const week = readWeek(workout?.content ?? "");
    const food = readDiet(diet?.content ?? "");
    const nth = workout ? planWeek(workout.starts_on, today()) : 0;
    return (
      <>
        <Top small={<><Link href="/trainer/plans">Plans</Link> / {client.name}</>} title="Edit plans."><Link className="pill sm" href={`/trainer/clients/${client.id}`}>View client</Link></Top>
        <div className="g g2" key={client.id}>
          <section className="panel card">
            <h2 className="pl">Workout plan {workout && <span className="plm">Updated {longDate(workout.updated_at)}</span>}</h2>
            <ActionForm action={savePlan.bind(null, client.id, "workout")} className="stack" label="Workout plan" key={workout?.updated_at}>
              <p className="note2">Give each day a name, then list its exercises, one on each line. Leave a day empty for rest.</p>
              {dayNames.map((d, i) => <div className="dayf" key={d}><label htmlFor={`d-${d}`}>{d}</label><input className="inp" id={`d-${d}`} name={d} maxLength={300} defaultValue={week.days[i]} placeholder="Rest" /><textarea className="inp" name={`${d}-exercises`} aria-label={`${d} exercises`} rows={2} defaultValue={week.exercises[i].join("\n")} placeholder="Back squat 5 x 5" /></div>)}
              <div className="fld"><label htmlFor="w-notes">Notes for the whole week</label><textarea className="inp tall" id="w-notes" name="notes" defaultValue={week.notes} /></div>
              <FileField type="workout" plan={workout} />
              {workout && (
                <div>
                  <label className="check"><input type="checkbox" name="new_plan" value="yes" defaultChecked={nth > planWeeks} />Start a new {planWeeks}-week plan from this week</label>
                  <p className="note2">{nth > planWeeks ? `This plan has run ${nth - 1} weeks.` : `This is week ${nth} of ${planWeeks}.`} Leave the box empty for a small change.</p>
                </div>
              )}
              <button className="pill red">Save workout plan</button>
            </ActionForm>
          </section>
          <section className="panel card">
            <h2 className="pl">Diet plan {diet && <span className="plm">Updated {longDate(diet.updated_at)}</span>}</h2>
            <ActionForm action={savePlan.bind(null, client.id, "diet")} className="stack" label="Diet plan" key={diet?.updated_at}>
              <p className="note2">One food on each line. Leave a meal empty if it is not in the plan.</p>
              {meals.map((m, i) => <div className="fld" key={m}><label htmlFor={`m-${i}`}>{m}</label><textarea className="inp meal" id={`m-${i}`} name={m} rows={2} defaultValue={food.meals[i].join("\n")} /></div>)}
              <div className="fld"><label htmlFor="diet-notes">Diet notes</label><textarea className="inp" id="diet-notes" name="notes" defaultValue={food.notes} /></div>
              <FileField type="diet" plan={diet} />
              <button className="pill red">Save diet plan</button>
            </ActionForm>
          </section>
        </div>
      </>
    );
  }
  const [clients, plans] = await Promise.all([getClients(), must((await portalDb()).from("workout_plans").select("client_id,type,updated_at,starts_on"))]);
  const when = (c: string, type: string) => {
    const plan = plans.find((p) => p.client_id === c && p.type === type);
    return plan ? shortDate(plan.updated_at) : <span className="st out">Not added</span>;
  };
  const age = (c: string) => { const p = plans.find((x) => x.client_id === c && x.type === "workout"); return p ? planWeek(p.starts_on, today()) : 0; };
  // Clients still waiting for a plan come first, then plans that have run their four weeks.
  const rank = (c: string) => (plans.filter((p) => p.client_id === c).length < 2 ? 0 : age(c) > planWeeks ? 1 : 2);
  return (
    <>
      <Top small={`A workout plan runs ${planWeeks} weeks. Clients who need a new one come first`} title="Plans." />
      <section className="panel card">
        {clients.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Plans">
            <table className="tbl">
              <thead><tr><th>Client</th><th>Workout plan</th><th>Diet plan</th><th>Status</th><th><span className="sr">Edit</span></th></tr></thead>
              <tbody>{[...clients].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => (
                <tr key={c.id}><td><b>{c.name}</b><small>{c.plan_name}</small></td><td>{when(c.id, "workout")}{age(c.id) > 0 && <small>{age(c.id) > planWeeks ? "New plan due" : `Week ${age(c.id)} of ${planWeeks}`}</small>}</td><td>{when(c.id, "diet")}</td><td><ClientStatus client={c} /></td><td className="r"><Link className="pill sm" href={`/trainer/plans?client=${c.id}`}>Edit<span className="sr"> plans for {c.name}</span></Link></td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="soft">LMF has not assigned you a client yet.</p>}
      </section>
    </>
  );
}
