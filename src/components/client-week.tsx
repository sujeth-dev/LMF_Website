import { WeekSchedule } from "./week-schedule";
import { today, weekOf } from "@/lib/format";
import { bestLifts, lastLifts } from "@/lib/lifts";
import { finishWorkout, undoWorkout } from "@/lib/member-actions";
import { getWorkoutLogs, type ClientRow, type WorkoutPlan } from "@/lib/portal";
import { dayNames, planWeek, readWeek } from "@/lib/week-plan";

/** This week's schedule for one client: the member trains from it, the trainer reads it. */
export async function ClientWeek({ client, plan, trainer, whatsapp }: { client: ClientRow; plan: WorkoutPlan; trainer?: boolean; whatsapp?: string }) {
  const { days, exercises } = readWeek(plan.content);
  if (!days.some(Boolean)) return null;
  const [now, logs] = [today(), await getWorkoutLogs(client.id)];
  const week = weekOf(now);
  const running = client.status === "active";
  const others = (day: number) => logs.filter((l) => l.week_start !== week || l.day !== day);
  return (
    <WeekSchedule
      days={days} exercises={exercises} week={week} now={now} nth={planWeek(plan.starts_on, now)} logs={logs.filter((l) => l.week_start === week)}
      last={dayNames.map((_, i) => lastLifts(logs, week, i))}
      best={dayNames.map((_, i) => Object.fromEntries(bestLifts(others(i)).map((b) => [b.name.trim().toLowerCase(), b.best])))}
      finish={!trainer && running ? finishWorkout : undefined} undo={!trainer && running ? undoWorkout : undefined}
      closed={trainer || running ? undefined : "You can save workouts while your plan is running."} trainer={trainer} whatsapp={whatsapp}
    />
  );
}
