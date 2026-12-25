import type { Metadata } from "next";
import { PlanFile, Top, WeekGrid } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { longDate } from "@/lib/format";
import { getClient, getWorkoutPlans } from "@/lib/portal";
import { readWeek } from "@/lib/week-plan";

export const metadata: Metadata = { title: "My plan" };

export default async function MyPlan() {
  const viewer = await requireMember();
  const [{ workout, diet }, me] = await Promise.all([getWorkoutPlans(viewer.id), getClient(viewer.id)]);
  const notes = workout && readWeek(workout.content).notes;
  return (
    <>
      <Top small={me?.trainer_name ? `From your trainer, ${me.trainer_name}` : "From your trainer"} title="My plan." />
      <section>
        <div className="pl"><h2>Workout plan</h2>{workout && <span className="plm">Updated {longDate(workout.updated_at)}</span>}</div>
        {workout ? (
          <>
            {readWeek(workout.content).days.some(Boolean) && <WeekGrid content={workout.content} />}
            {(notes || workout.file_path) && <div className="panel card mt">{notes && <p className="lines">{notes}</p>}<PlanFile plan={workout} /></div>}
          </>
        ) : <div className="panel card"><p className="soft">Your trainer has not added your workout plan yet.</p></div>}
      </section>
      <section className="mt" style={{ paddingTop: 14 }}>
        <div className="pl"><h2>Diet plan</h2>{diet && <span className="plm">Updated {longDate(diet.updated_at)}</span>}</div>
        <div className="panel card">
          {diet ? <>{diet.content && <p className="lines">{diet.content}</p>}<PlanFile plan={diet} /></> : <p className="soft">Your trainer has not added your diet plan yet.</p>}
        </div>
      </section>
    </>
  );
}
