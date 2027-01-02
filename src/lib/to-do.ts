import { addDays, shortDate, weekOf, whatsappUrl } from "./format";
import type { CheckIn, ClientRow, WorkoutPlan } from "./portal";
import { planWeek, planWeeks } from "./week-plan";

/** `key` is there only for work we cannot see happen, such as a call: the trainer marks it done. */
export type Work = { text: string; href: string; key?: string };
export type WorkRow = { id: string; name: string; plan: string; work: Work[] };

/** One row for each client, with the work the trainer has to do now. Clients with work come first, most urgent kind first. */
export function toDo(
  clients: ClientRow[], plans: Pick<WorkoutPlan, "client_id" | "type" | "starts_on">[], waiting: Pick<CheckIn, "id" | "client_id">[],
  calls: { check_in_id: string; client_id: string }[], done: { client_id: string; task: string }[], now: string,
): WorkRow[] {
  const rows = clients.map((c) => {
    const active = c.status === "active";
    const hi = `Hi ${c.name.split(" ")[0]}`;
    const message = (text: string) => whatsappUrl(c.phone ?? undefined, text) ?? `/trainer/clients/${c.id}`;
    const has = (type: string) => plans.find((p) => p.client_id === c.id && p.type === type);
    const [workout, diet] = [has("workout"), has("diet")];
    const over = workout && planWeek(workout.starts_on, now) > planWeeks;
    const work: (Work & { rank: number })[] = [];
    for (const w of waiting) if (w.client_id === c.id) work.push({ rank: 0, text: "Review check-in", href: `/trainer/check-ins?id=${w.id}` });
    if (active && (!workout || !diet || over)) {
      const text = !workout && !diet ? "Write workout and diet plan" : !workout ? "Write workout plan" : over ? "Write next workout plan" : "Write diet plan";
      work.push({ rank: 1, text, href: `/trainer/plans?client=${c.id}${workout && !over ? "&view=diet" : ""}` });
    }
    for (const r of calls) if (r.client_id === c.id) work.push({ rank: 2, text: "Call client", href: c.phone ? `tel:${c.phone}` : `/trainer/clients/${c.id}`, key: `call:${r.check_in_id}` });
    if (active && c.missed_last) work.push({ rank: 3, text: "Ask for missed check-in", href: message(`${hi}, we did not get your check-in last week. Please send this week's when you can.`), key: `missed:${weekOf(now)}` });
    if (c.ends_on && ((active && c.days_left <= 7) || (c.status === "ended" && c.ends_on >= addDays(now, -7)))) {
      const ends = `${active ? "ends" : "ended"} ${c.ends_on === now ? "today" : `on ${shortDate(c.ends_on)}`}`;
      work.push({ rank: 4, text: `Discuss renewal, ${ends}`, href: message(`${hi}, your LMF plan ${ends}. Would you like to continue?`), key: `renew:${c.ends_on}` });
    }
    const left = work.filter((w) => !w.key || !done.some((d) => d.client_id === c.id && d.task === w.key));
    return { id: c.id, name: c.name, plan: c.plan_name ?? "No plan", work: left, shown: active || c.status === "paused" || left.length > 0 };
  });
  const rank = (r: (typeof rows)[number]) => r.work[0]?.rank ?? 9;
  return rows.filter((r) => r.shown).sort((a, b) => rank(a) - rank(b)).map(({ id, name, plan, work }) => ({ id, name, plan, work: work.map(({ text, href, key }) => ({ text, href, ...(key && { key }) })) }));
}
