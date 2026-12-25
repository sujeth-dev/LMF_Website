export const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type WeekPlan = { days: string[]; notes: string };

/** A workout plan is stored as plain text: "Mon: Squats 5 x 5" lines, then notes. */
export function readWeek(content: string): WeekPlan {
  const days = dayNames.map(() => "");
  const rest: string[] = [];
  for (const line of content.split("\n")) {
    const m = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun):\s?(.*)$/.exec(line);
    const i = m ? dayNames.indexOf(m[1] as (typeof dayNames)[number]) : -1;
    if (m && !rest.some((l) => l.trim()) && !days[i]) days[i] = m[2];
    else rest.push(line);
  }
  return { days, notes: rest.join("\n").trim() };
}

export const writeWeek = ({ days, notes }: WeekPlan) =>
  [dayNames.map((d, i) => (days[i]?.trim() ? `${d}: ${days[i].trim().replace(/\s*\n\s*/g, ", ")}` : "")).filter(Boolean).join("\n"), notes.trim()].filter(Boolean).join("\n\n");
