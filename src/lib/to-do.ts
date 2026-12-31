import { addDays, shortDate, weekOf, whatsappUrl } from "./format";
import type { CheckIn, ClientRow, WorkoutPlan } from "./portal";
import { planWeek, planWeeks } from "./week-plan";

export type Task = { key: string; name: string; client: string; why: string; label: string; href: string; message?: boolean };
export type TaskGroup = { title: string; tasks: Task[] };

/** Everything a trainer has to do now, most urgent kind first. Each task says who, why, and opens the right place. */
export function toDo(clients: ClientRow[], plans: Pick<WorkoutPlan, "client_id" | "type" | "starts_on">[], waiting: Pick<CheckIn, "id" | "client_id" | "week_start">[], now: string): TaskGroup[] {
  const by = new Map(clients.map((c) => [c.id, c]));
  const active = clients.filter((c) => c.status === "active");
  const first = (c: ClientRow) => c.name.split(" ")[0];
  // A message is ticked off for the week (or the end date) it was about, so it comes back only when it is due again.
  const message = (c: ClientRow, kind: string, why: string, text: string): Task => {
    const chat = whatsappUrl(c.phone ?? undefined, text);
    return { key: `${kind}:${c.id}`, name: c.name, client: c.id, why, label: chat ? "Message" : "View client", href: chat ?? `/trainer/clients/${c.id}`, message: !!chat };
  };
  const writing = active.flatMap((c): Task[] => {
    const [workout, diet] = ["workout", "diet"].map((t) => plans.find((p) => p.client_id === c.id && p.type === t));
    const due = !!workout && planWeek(workout.starts_on, now) > planWeeks;
    if (workout && diet && !due) return [];
    const why = !workout && !diet ? "No workout or diet plan yet" : !workout ? "No workout plan yet" : due ? `${planWeeks}-week plan is over${diet ? "" : ", no diet plan yet"}` : "No diet plan yet";
    return [{ key: `plan:${c.id}`, name: c.name, client: c.id, why: c.goal ? why : `${why}. Profile not filled in`, label: due ? "New plan" : "Write plan", href: `/trainer/plans?client=${c.id}${workout && !due ? "&view=diet" : ""}` }];
  });
  const over = clients.filter((c) => (c.status === "active" && c.days_left <= 7) || (c.status === "ended" && c.ends_on !== null && c.ends_on >= addDays(now, -7)))
    .sort((a, b) => a.ends_on!.localeCompare(b.ends_on!));
  return [
    { title: "Answer check-ins", tasks: waiting.filter((w) => by.has(w.client_id)).map((w) => ({ key: `check-in:${w.id}`, name: by.get(w.client_id)!.name, client: w.client_id, why: `Week of ${shortDate(w.week_start)}`, label: "Answer", href: `/trainer/check-ins?client=${w.client_id}` })) },
    { title: "Write plans", tasks: writing },
    { title: "Ask for a missed check-in", tasks: active.filter((c) => c.missed_last).map((c) => message(c, `missed:${weekOf(now)}`, c.last_check_in ? `Last sent for the week of ${shortDate(c.last_check_in)}` : "None sent yet", `Hi ${first(c)}, I did not get your check-in last week. Please send this week's when you can.`)) },
    { title: "Talk about renewing", tasks: over.map((c) => { const ended = c.status === "ended"; return message(c, `ends:${c.ends_on}`, `Plan ${ended ? "ended" : "ends"} ${c.ends_on === now ? "today" : `on ${shortDate(c.ends_on!)}`}`, `Hi ${first(c)}, your LMF plan ${ended ? "ended" : "ends"} on ${shortDate(c.ends_on!)}. Would you like to continue?`); }) },
  ].filter((g) => g.tasks.length);
}
