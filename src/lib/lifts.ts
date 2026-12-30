/** One finished workout. `day` is 0 for Monday. */
export type WorkoutLog = { week_start: string; day: number; title: string; lifts: Record<string, number>; done_on: string };
export type Best = { name: string; first: number; best: number; on: string; times: number };

const same = (name: string) => name.trim().toLowerCase();

/** The weight used the last time before one workout, for every exercise. `logs` are newest first. */
export function lastLifts(logs: WorkoutLog[], week: string, day?: number) {
  const last: Record<string, number> = {};
  for (const log of logs) {
    if (log.week_start === week && log.day === day) continue;
    for (const [name, kg] of Object.entries(log.lifts)) last[same(name)] ??= kg;
  }
  return last;
}
export const lastOf = (last: Record<string, number>, name: string): number | undefined => last[same(name)];

/** First and best weight of every exercise, biggest gain first. */
export function bestLifts(logs: WorkoutLog[]): Best[] {
  const all = new Map<string, Best>();
  for (const log of [...logs].reverse())
    for (const [name, kg] of Object.entries(log.lifts)) {
      const b = all.get(same(name));
      if (!b) all.set(same(name), { name, first: kg, best: kg, on: log.done_on, times: 1 });
      else { b.times++; if (kg > b.best) { b.best = kg; b.on = log.done_on; } }
    }
  return [...all.values()].sort((a, b) => b.best - b.first - (a.best - a.first) || b.best - a.best);
}
