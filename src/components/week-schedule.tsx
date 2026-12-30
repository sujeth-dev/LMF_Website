"use client";
import Link from "next/link";
import { startTransition, useEffect, useId, useOptimistic, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { addDays, kg, shortDate, whatsappUrl } from "@/lib/format";
import { lastOf, type WorkoutLog } from "@/lib/lifts";
import { dayNames, dayStatus, fullDayNames, planWeeks, splitExercise, takesWeight, type DayStatus } from "@/lib/week-plan";
import { toast } from "./action-form";
import { Plates } from "./plates";

const words: Record<DayStatus, string> = { done: "Done", today: "Today", next: "Coming up", left: "Still open", rest: "Rest" };
const marks: Record<DayStatus, string> = { done: "M7.5 12.5l3 3 6-6.5", today: "M12 12h.01", next: "", left: "", rest: "M8 12h8" };

type Props = {
  days: string[]; exercises: string[][];
  /** Monday of this week and today, in India. */
  week: string; now: string;
  /** Which week of the four-week plan this is. */
  nth: number;
  /** This week's finished workouts. */
  logs: WorkoutLog[];
  /** For each day, the weight used the last time and the best before it. */
  last: Record<string, number>[]; best: Record<string, number>[];
  /** Left out where the week can only be read. */
  finish?: (week: string, day: number, weights: Record<string, number>) => Promise<ActionState>;
  undo?: (week: string, day: number) => Promise<ActionState>;
  /** Why saving is closed. */
  closed?: string;
  trainer?: boolean;
  whatsapp?: string;
};

/** The week as seven stacks of plates. The chosen day opens below, ready to train from. */
export function WeekSchedule({ days, exercises, week, now, nth, logs, last, best, finish, undo, closed, trainer, whatsapp }: Props) {
  const id = useId();
  const [saved, setSaved] = useOptimistic(logs, (list, next: WorkoutLog | number) => (typeof next === "number" ? list.filter((l) => l.day !== next) : [...list, next]));
  const [busy, setBusy] = useState(false);
  const today = Math.min(6, Math.max(0, Array.from({ length: 7 }, (_, i) => addDays(week, i)).indexOf(now)));
  const [picked, setPicked] = useState(today);
  const [draft, setDraft] = useDraft(week);
  const can = !!finish && !!undo;

  const all = dayNames.map((name, i) => {
    const date = addDays(week, i);
    const planned = !!days[i]?.trim();
    const log = saved.find((l) => l.day === i);
    const lines = (exercises[i] ?? []).map(splitExercise);
    const status = dayStatus(date, { planned: planned || !!log, done: !!log, now });
    const ticked = lines.filter((x) => draft[`${i}|${x.name}`]?.ok).length;
    return { i, name, full: fullDayNames[i], date, planned, log, lines, status, title: log?.title ?? (planned ? days[i] : "Rest"), filled: log ? lines.length || 1 : can ? ticked : 0 };
  });
  const counted = all.filter((d) => d.status !== "rest");
  const finished = counted.filter((d) => d.log).length;
  const day = all[picked];
  const open = can && !day.log && day.planned;
  const news = day.log ? Object.entries(day.log.lifts).filter(([name, v]) => (lastOf(best[picked], name) ?? Infinity) < v) : [];

  const set = (name: string, change: Partial<Entry>) => setDraft((d) => ({ ...d, [`${picked}|${name}`]: { ...(d[`${picked}|${name}`] ?? { ok: false, kg: "" }), ...change } }));
  const save = () => {
    const weights: Record<string, number> = {};
    for (const { name } of day.lines) {
      const typed = draft[`${picked}|${name}`]?.kg.trim().replace(",", ".");
      if (!typed) continue;
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(typed) || Number(typed) <= 0 || Number(typed) > 500) return toast(`Check the weight for ${name}.`);
      weights[name] = Number(typed);
    }
    setBusy(true);
    startTransition(async () => {
      setSaved({ week_start: week, day: day.i, title: day.title, lifts: weights, done_on: now });
      const result = await finish!(week, day.i, weights).catch(() => null);
      setBusy(false);
      toast(result?.message ?? "We could not save this. Please try again.");
    });
  };
  const reopen = () => {
    setBusy(true);
    // What was saved goes back into the boxes, also on another phone.
    setDraft((d) => ({ ...d, ...Object.fromEntries(day.lines.map(({ name }) => [`${day.i}|${name}`, { ok: false, kg: String(day.log!.lifts[name] ?? "") }])) }));
    startTransition(async () => {
      setSaved(day.i);
      const result = await undo!(week, day.i).catch(() => null);
      setBusy(false);
      toast(result?.message ?? "We could not save this. Please try again.");
    });
  };
  const ask = !trainer && day.planned ? whatsappUrl(whatsapp, `Hi, I have a question about ${day.full}'s workout, ${day.title}.`) : null;

  return (
    <div className="wks">
      <div className="wksh">
        <div><h2>This week.</h2><span>{shortDate(week)} to {shortDate(addDays(week, 6))}{nth <= planWeeks && `, week ${nth} of ${planWeeks}`}</span></div>
        {counted.length > 0 && <p><b>{finished} of {counted.length}</b><span>{counted.length === 1 ? "workout" : "workouts"} done</span></p>}
      </div>
      <div className="wkrow" role="group" aria-label="Days of this week">
        {all.map((d, i) => (
          <button key={d.date} type="button" className={d.status} aria-pressed={i === picked} aria-controls={`${id}-day`} onClick={() => setPicked(i)}>
            <span className="dt"><span>{d.name}</span> <b>{Number(d.date.slice(8))}</b></span>
            <Mark status={d.status} />
            {d.status === "rest" ? <span className="plates" /> : <Plates total={d.lines.length} filled={d.filled} />}
            <strong>{d.title}</strong>
            <em>{i === 6 && d.status === "rest" ? "Check-in" : d.status === "rest" ? "" : words[d.status]}</em>
          </button>
        ))}
      </div>
      <section className={`wkday card ${day.log ? "fin" : ""}`} id={`${id}-day`} aria-label={`${day.full}'s workout`}>
        <div className="wkt">
          <small>{day.full}, {shortDate(day.date)}</small>
          <h3>{day.title}</h3>
          {day.log ? (
            <>
              <p className="wkmsg"><b>Done{day.log.done_on !== day.date && ` on ${shortDate(day.log.done_on)}`}.</b>{can && " Your trainer can see it."}</p>
              {news.map(([name, v]) => <p className="wkbest" key={name}><b>New best</b>{name} {kg(v)}, up from {kg(lastOf(best[picked], name)!)}</p>)}
              {!trainer && <div className="wkacts"><Link className="pill red sm" href={news.length ? `/member/share?card=best&lift=${encodeURIComponent(news[0][0])}` : "/member/share?card=week"}>Make a share card</Link>{can && <button type="button" className="pill sm" disabled={busy} onClick={reopen}>Undo</button>}</div>}
            </>
          ) : open ? (
            <>
              {day.status !== "today" && <p className="wkmsg">{day.status === "left" ? "Missed it? You can still do it this week." : "You can also do this one early."}</p>}
              <button type="button" className="pill red" disabled={busy} onClick={save}>Finish workout</button>
            </>
          ) : closed && day.planned ? <p className="wkmsg">{closed}</p> : null}
          {ask && <a className="wkask" href={ask} target="_blank" rel="noreferrer">Ask your trainer about this workout</a>}
        </div>
        {day.status === "rest" ? <p className="wkrest">{trainer ? "Rest day." : picked === 6 ? "Rest day. Send your weekly check-in by the end of today." : "Rest day. Nothing to do."}</p>
        : !day.lines.length ? <p className="wkrest">{trainer ? "No exercises written for this day." : "Your trainer has not listed exercises for this day."}</p>
        : (
          <ul className="wkex">
            {day.lines.map(({ name, sets }, n) => {
              const entry = draft[`${picked}|${name}`];
              const before = lastOf(last[picked], name);
              const used = day.log?.lifts[name];
              const text = <span><b>{name}</b><small>{sets}{before !== undefined && <i>Last time {kg(before)}</i>}</small></span>;
              return (
                <li key={`${n}${name}`}>
                  {open ? <label><input type="checkbox" className="ck" checked={!!entry?.ok} onChange={(e) => set(name, { ok: e.target.checked })} />{text}</label> : <div>{text}</div>}
                  {open && takesWeight(sets) && (
                    <span className="wkkg"><input className="inp" inputMode="decimal" maxLength={6} aria-label={`${name}, weight in kg`} placeholder="0" value={entry?.kg ?? ""} onChange={(e) => set(name, { kg: e.target.value, ...(e.target.value && { ok: true }) })} /><span aria-hidden="true">kg</span></span>
                  )}
                  {used !== undefined && <strong>{kg(used)}</strong>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

const Mark = ({ status }: { status: DayStatus }) => (
  <svg className="mk" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" />{marks[status] && <path d={marks[status]} />}</svg>
);

type Entry = { ok: boolean; kg: string };
type Draft = Record<string, Entry>;
/** A half-finished workout stays on this phone until it is saved, so a locked screen loses nothing. */
function useDraft(week: string) {
  const [draft, set] = useState<Draft>({});
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem("lmf-workout") ?? "null");
      if (kept?.week === week && typeof kept.draft === "object") startTransition(() => set(kept.draft));
    } catch { /* No storage: it lasts until the page closes. */ }
  }, [week]);
  const save = (change: (d: Draft) => Draft) => set((old) => {
    const next = change(old);
    try { localStorage.setItem("lmf-workout", JSON.stringify({ week, draft: next })); } catch { /* As above. */ }
    return next;
  });
  return [draft, save] as const;
}
