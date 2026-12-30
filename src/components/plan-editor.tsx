"use client";
import { useState } from "react";
import { ActionForm } from "./action-form";
import { PlanFile } from "./portal-parts";
import type { PortalAction } from "@/lib/action-state";
import type { WorkoutPlan } from "@/lib/portal";
import { dayNames, exerciseLines, fullDayNames, meals, planWeek, planWeeks, readDiet, readWeek } from "@/lib/week-plan";

type Kind = "workout" | "diet";
type Row = { title: string; lines: string };
export type OtherPlan = { id: string; name: string; type: Kind; content: string };
type Plans = Record<Kind, WorkoutPlan | null>;

const words = {
  workout: { name: "Workout", rows: fullDayNames, keys: dayNames, empty: "Rest", notes: "Notes for the whole week" },
  diet: { name: "Diet", rows: meals, keys: meals, empty: "Not in the plan", notes: "Diet notes" },
} as const;

function read(type: Kind, content: string): { rows: Row[]; notes: string } {
  if (type === "diet") { const d = readDiet(content); return { rows: d.meals.map((m) => ({ title: "", lines: m.join("\n") })), notes: d.notes }; }
  const w = readWeek(content);
  return { rows: w.days.map((title, i) => ({ title, lines: w.exercises[i].join("\n") })), notes: w.notes };
}

/** One plan: a short list of days or meals, and only the chosen one open for typing. */
function PlanForm({ type, plan, others, action, first, now }: { type: Kind; plan: WorkoutPlan | null; others: OtherPlan[]; action: PortalAction; first: string; now: string }) {
  const t = words[type];
  const [saved] = useState(() => read(type, plan?.content ?? ""));
  const [rows, setRows] = useState(saved.rows);
  const [notes, setNotes] = useState(saved.notes);
  const [open, setOpen] = useState(-1);
  const [file, setFile] = useState(false);
  const changed = file || notes !== saved.notes || JSON.stringify(rows) !== JSON.stringify(saved.rows);
  const set = (i: number, part: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...part } : r)));
  const nth = plan && type === "workout" ? planWeek(plan.starts_on, now) : 0;
  const due = nth > planWeeks;
  const copy = (id: string) => {
    const from = others.find((o) => o.id === id);
    if (!from || (rows.some((r) => r.title || r.lines) && !window.confirm(`Replace this ${type} plan with ${from.name}'s? ${first} sees it only after you save.`))) return;
    setRows(read(type, from.content).rows);
    setOpen(-1);
  };
  const about = (r: Row) => {
    const lines = exerciseLines(r.lines);
    if (type === "diet") return lines.join(", ");
    return [r.title.trim() || (lines.length ? "Workout" : ""), lines.length && `${lines.length} ${lines.length === 1 ? "exercise" : "exercises"}`].filter(Boolean).join(", ");
  };
  const renew = <button className={`pill ${due ? "red" : ""}`} name="new_plan" value="yes">{due ? `Start the next ${planWeeks} weeks` : `Save as a new ${planWeeks}-week plan`}</button>;
  return (
    <ActionForm action={action} className="pled" label={`${t.name} plan`}>
      {type === "workout" && plan && <p className="soft">{due ? `The ${planWeeks} weeks are over. Change what you need, then start the next ${planWeeks} weeks.` : `Week ${nth} of ${planWeeks}.`}</p>}
      {others.length > 0 && (
        <div className="fld"><label htmlFor={`${type}-copy`}>Start from another client&apos;s plan</label>
          <select className="inp" id={`${type}-copy`} value="" onChange={(e) => copy(e.target.value)}>
            <option value="">Choose a client</option>
            {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      )}
      <ul className="plrows">
        {rows.map((r, i) => {
          const [name, key, id] = [t.rows[i], t.keys[i], `${type}-${i}`];
          return (
            <li key={key}>
              <button type="button" aria-expanded={open === i} aria-controls={id} onClick={() => setOpen(open === i ? -1 : i)}>
                <b>{name}</b><span className={about(r) ? "" : "none"}>{about(r) || t.empty}</span><em aria-hidden="true">{open === i ? "Close" : about(r) ? "Edit" : "Add"}</em>
              </button>
              <div id={id} hidden={open !== i}>
                {type === "workout" && <div className="fld"><label htmlFor={`${id}-t`}>What is {name} for?</label><input className="inp" id={`${id}-t`} name={key} maxLength={300} value={r.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Lower, heavy" /></div>}
                <div className="fld"><label htmlFor={`${id}-l`}>{type === "workout" ? `${name} exercises` : `${name} foods`}, one on each line</label><textarea className="inp meal" id={`${id}-l`} name={type === "workout" ? `${key}-exercises` : key} rows={4} value={r.lines} onChange={(e) => set(i, { lines: e.target.value })} placeholder={type === "workout" ? "Back squat 5 x 5" : "2 rotis"} /></div>
                {about(r) && <button type="button" className="tlink" onClick={() => set(i, { title: "", lines: "" })}>{type === "workout" ? "Make it a rest day" : "Clear this meal"}</button>}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="fld"><label htmlFor={`${type}-notes`}>{t.notes} (optional)</label><textarea className="inp meal" id={`${type}-notes`} name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <div className="fld">
        <label htmlFor={`${type}-file`}>{plan?.file_path ? "Replace the file" : "Add a file (optional)"}</label>
        <input className="inp file" id={`${type}-file`} name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(!!e.target.files?.length)} />
        <p className="note2">PDF or picture, up to 4 MB. It can be the whole plan if you already have one.</p>
        {plan?.file_path && <div className="btnrow" style={{ justifyContent: "flex-start" }}><PlanFile plan={plan} /><label className="check"><input type="checkbox" name="remove_file" value="yes" onChange={(e) => setFile(e.target.checked)} />Remove the file</label></div>}
      </div>
      <div className="plsave">
        {due && renew}
        <button className={`pill ${due ? "" : "red"}`}>{plan ? "Save changes" : `Save ${type} plan`}</button>
        {changed && <span>Not saved yet</span>}
      </div>
      {nth > 0 && !due && <div><p className="note2">Changing the whole plan? This starts again at week 1.</p>{renew}</div>}
    </ActionForm>
  );
}

/** Both forms stay on the page, so switching between them loses nothing. */
export function PlanEditor({ plans, others, actions, first, now, view }: { plans: Plans; others: OtherPlan[]; actions: Record<Kind, PortalAction>; first: string; now: string; view: Kind }) {
  const [tab, setTab] = useState(view);
  return (
    <>
      <div className="segs" role="group" aria-label="Plan">
        {(["workout", "diet"] as const).map((k) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{words[k].name}</button>)}
      </div>
      {(["workout", "diet"] as const).map((k) => (
        <section className="panel card mt plpan" key={k} hidden={tab !== k}>
          <PlanForm key={plans[k]?.updated_at} type={k} plan={plans[k]} others={others.filter((o) => o.type === k)} action={actions[k]} first={first} now={now} />
        </section>
      ))}
    </>
  );
}
