import type { Metadata } from "next";
import Link from "next/link";
import { MealList } from "@/components/meal-list";
import { Plates } from "@/components/plates";
import { PlanFile, Tabs, Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { addDays, kg, longDate, shortDate, today, weekOf } from "@/lib/format";
import { lastLifts, lastOf } from "@/lib/lifts";
import { getClient, getWorkoutLogs, getWorkoutPlans } from "@/lib/portal";
import { fullDayNames, meals, planWeek, planWeeks, readDiet, readWeek, splitExercise } from "@/lib/week-plan";

export const metadata: Metadata = { title: "My plan" };

export default async function MyPlan({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const viewer = await requireMember();
  const [{ workout, diet }, me, logs, { view }] = await Promise.all([getWorkoutPlans(viewer.id), getClient(viewer.id), getWorkoutLogs(viewer.id), searchParams]);
  const food = view === "diet";
  return (
    <>
      <Top small={me?.trainer_name ? `From your trainer, ${me.trainer_name}` : "From your trainer"} title="My plan.">
        <Tabs label="Plans" items={[{ href: "/member/plan", text: "Workout", on: !food }, { href: "/member/plan?view=diet", text: "Diet", on: food }]} />
      </Top>
      {food ? dietView() : workoutView()}
    </>
  );

  function workoutView() {
    if (!workout) return <div className="panel card"><p className="soft">Your trainer has not added your workout plan yet.</p></div>;
    const { days, exercises, notes } = readWeek(workout.content);
    const [now, last] = [today(), lastLifts(logs, "")];
    const nth = planWeek(workout.starts_on, now);
    const training = days.flatMap((title, i) => (title ? [{ i, title, lines: exercises[i].map(splitExercise) }] : []));
    const current = Math.round((Date.parse(now) - Date.parse(weekOf(now))) / 86_400_000);
    return (
      <>
        <section className="panel card plan4">
          <div className="wksh">
            <div><h2>{nth <= planWeeks ? `Week ${nth} of ${planWeeks}.` : "New plan due."}</h2><span>{nth <= planWeeks ? "The same week repeats for four weeks. Then your trainer writes the next plan." : "Keep going with this plan until your trainer adds the next one."}</span></div>
          </div>
          <ol>{Array.from({ length: planWeeks }, (_, i) => {
            const from = addDays(workout.starts_on, i * 7);
            const count = logs.filter((l) => l.week_start === from).length;
            return <li key={i} className={i + 1 === nth ? "now" : i + 1 < nth ? "past" : ""} aria-current={i + 1 === nth ? "step" : undefined}><i /><b>{shortDate(from)}</b><span>{i + 1 <= nth ? `${count} of ${training.length} done` : "Coming up"}</span></li>;
          })}</ol>
        </section>
        <div className="pdays">
          {training.map(({ i, title, lines }) => (
            <section key={i} className={`card ${i === current ? "now" : ""}`}>
              <header><div><small>{fullDayNames[i]}{i === current && ", today"}</small><h3>{title}</h3></div><Plates total={lines.length} filled={lines.length} /></header>
              {lines.length > 0 && <ul>{lines.map(({ name, sets }, n) => { const w = lastOf(last, name); return <li key={n}><span>{name}</span><b>{sets}</b>{w !== undefined && <small>Last {kg(w)}</small>}</li>; })}</ul>}
              {i === current && <Link className="pill red sm" href="/member">Start this workout</Link>}
            </section>
          ))}
        </div>
        {(notes || workout.file_path) && <section className="panel card mt"><h2 className="pl">From your trainer</h2>{notes && <p className="lines">{notes}</p>}<div className="btnrow" style={{ justifyContent: "flex-start" }}><PlanFile plan={workout} /></div></section>}
        <p className="note2">Updated {longDate(workout.updated_at)}. <Link href="/member/share?card=plan">Make a card of this plan</Link></p>
      </>
    );
  }

  function dietView() {
    if (!diet) return <div className="panel card"><p className="soft">Your trainer has not added your diet plan yet.</p></div>;
    const { meals: list, notes } = readDiet(diet.content);
    const day = meals.flatMap((name, i) => (list[i].length ? [{ name, items: list[i] }] : []));
    return (
      <>
        {day.length > 0 && <MealList meals={day} day={today()} />}
        {(notes || diet.file_path) && <section className={`panel card ${day.length ? "mt" : ""}`}><h2 className="pl">From your trainer</h2>{notes && <p className="lines">{notes}</p>}<div className="btnrow" style={{ justifyContent: "flex-start" }}><PlanFile plan={diet} /></div></section>}
        <p className="note2">Updated {longDate(diet.updated_at)}.</p>
      </>
    );
  }
}
