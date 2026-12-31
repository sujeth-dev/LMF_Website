export const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const fullDayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type WeekPlan = { days: string[]; exercises: string[][]; notes: string };

/** A workout plan is stored as plain text: "Mon: Lower, heavy", its "- Back squat 5 x 5" lines, then notes. */
export function readWeek(content: string): WeekPlan {
  const days = dayNames.map(() => "");
  const exercises: string[][] = dayNames.map(() => []);
  const rest: string[] = [];
  let open = -1; // The day the next "- " line belongs to. A blank line closes it.
  for (const line of content.split("\n")) {
    const m = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun):\s?(.*)$/.exec(line);
    const i = m ? dayNames.indexOf(m[1] as (typeof dayNames)[number]) : -1;
    if (m && !rest.some((l) => l.trim()) && !days[i]) { days[i] = m[2]; open = i; }
    else if (open >= 0 && line.startsWith("- ")) exercises[open].push(line.slice(2));
    else { open = -1; rest.push(line); }
  }
  return { days, exercises, notes: rest.join("\n").trim() };
}

/** One exercise a line, without the bullets people type. */
export const exerciseLines = (text: string) => text.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);

export const writeWeek = ({ days, exercises, notes }: WeekPlan) =>
  [dayNames.flatMap((d, i) => {
    const title = days[i]?.trim().replace(/\s*\n\s*/g, ", ") || (exercises[i]?.length ? "Workout" : "");
    return title ? [`${d}: ${title}`, ...exercises[i].map((x) => `- ${x}`)] : [];
  }).join("\n"), notes.trim()].filter(Boolean).join("\n\n");

/** "Back squat 5 x 5" → name and sets. Anything unclear stays whole. */
export function splitExercise(line: string) {
  const m = /^(.*?\D)[\s,:–-]+((?:\d+\s*[x×]\s*(?:\d|max|failure|amrap).*)|(?:\d+(?:[.-]\d+)?\s*(?:min|mins|minutes|sec|secs|seconds|km|m|reps|sets)\b.*))$/i.exec(line);
  return m ? { name: m[1].replace(/[\s,:–-]+$/, ""), sets: m[2] } : { name: line, sets: "" };
}

/** One line of a plan in the parts a trainer changes: "Back squat | 5 | 5", "rotis | | 2". */
export type PlanItem = { name: string; sets: string; amount: string };
export function readItem(type: "workout" | "diet", line: string): PlanItem {
  if (type === "diet") {
    const m = /^((?:\d+(?:[./]\d+)?|½)(?:\s*(?:g|ml|cups?|bowls?|tbsp|tsp|slices?|glass(?:es)?|scoops?|pieces?|handfuls?)\b(?: of\b)?)?)\s+(.+)$/i.exec(line);
    return { name: m ? m[2] : line, sets: "", amount: m ? m[1] : "" };
  }
  const { name, sets } = splitExercise(line);
  const m = /^(\d+)\s*[x×]\s*(.+)$/i.exec(sets);
  return { name, sets: m ? m[1] : "", amount: m ? m[2] : sets };
}
export function writeItem(type: "workout" | "diet", { name, sets, amount }: PlanItem) {
  const [n, a] = [name.trim(), amount.trim()];
  if (!n) return "";
  if (type === "diet") return `${a} ${n}`.trim();
  return `${n} ${sets ? `${sets} x ${a || "10"}` : /^\d+(-\d+)?$/.test(a) ? `${a} reps` : a}`.trim();
}

/** Sets of a fixed number of reps can be loaded. Timed work and walks cannot. */
export const takesWeight = (sets: string) => /^\d+\s*[x×]\s*\d+/i.test(sets) && !/\d\s*(sec\w*|min\w*|km|m)\b/i.test(sets);

export type DayStatus = "done" | "today" | "next" | "left" | "rest";
export const dayStatus = (day: string, o: { planned: boolean; done: boolean; now: string }): DayStatus =>
  o.done ? "done" : !o.planned ? "rest" : day === o.now ? "today" : day > o.now ? "next" : "left";

/** A workout plan runs for four weeks, then the trainer writes the next one. */
export const planWeeks = 4;
export const planWeek = (startsOn: string, now: string) => Math.max(1, Math.floor((Date.parse(now) - Date.parse(startsOn)) / 604_800_000) + 1);

export const meals = ["Early morning", "Breakfast", "Mid-morning", "Lunch", "Evening snack", "Dinner", "Before bed"] as const;
export type DietPlan = { meals: string[][]; notes: string };

/** A diet plan is plain text too: "Breakfast:", its "- 3 eggs" lines, then notes. */
export function readDiet(content: string): DietPlan {
  const list: string[][] = meals.map(() => []);
  const rest: string[] = [];
  let open = -1;
  for (const line of content.split("\n")) {
    const at = rest.some((l) => l.trim()) ? -1 : meals.findIndex((m) => line.toLowerCase().startsWith(`${m.toLowerCase()}:`));
    if (at >= 0 && !list[at].length) { open = at; const same = line.slice(meals[at].length + 1).trim(); if (same) list[at].push(same); }
    else if (open >= 0 && line.startsWith("- ")) list[open].push(line.slice(2));
    else { open = -1; rest.push(line); }
  }
  return { meals: list, notes: rest.join("\n").trim() };
}
export const writeDiet = ({ meals: list, notes }: DietPlan) =>
  [meals.flatMap((m, i) => (list[i].length ? [`${m}:`, ...list[i].map((x) => `- ${x}`)] : [])).join("\n"), notes.trim()].filter(Boolean).join("\n\n");
