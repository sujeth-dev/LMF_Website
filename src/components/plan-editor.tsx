"use client";
import { useState, useTransition } from "react";
import { ActionForm, toast } from "./action-form";
import { newItem, PlanItems, type Item } from "./plan-items";
import { PlanFile } from "./portal-parts";
import type { PortalAction } from "@/lib/action-state";
import { readyPlans, type ReadyPlan } from "@/lib/plan-library";
import type { WorkoutPlan } from "@/lib/portal";
import { removeTemplate, saveTemplate } from "@/lib/trainer-actions";
import { dayNames, fullDayNames, meals, planWeek, planWeeks, readDiet, readWeek, writeDiet, writeItem, writeWeek } from "@/lib/week-plan";

type Kind = "workout" | "diet";
type Row = { title: string; items: Item[] };
export type OtherPlan = { id: string; name: string; type: Kind; content: string };
type Plans = Record<Kind, WorkoutPlan | null>;

const words = {
  workout: { name: "Workout", rows: fullDayNames, keys: dayNames, empty: "Rest", notes: "Notes for the whole week" },
  diet: { name: "Diet", rows: meals, keys: meals, empty: "Not in the plan", notes: "Diet notes" },
} as const;

function read(type: Kind, content: string): { rows: Row[]; notes: string } {
  if (type === "diet") { const d = readDiet(content); return { rows: d.meals.map((m) => ({ title: "", items: m.map((l) => newItem(type, l)) })), notes: d.notes }; }
  const w = readWeek(content);
  return { rows: w.days.map((title, i) => ({ title, items: w.exercises[i].map((l) => newItem(type, l)) })), notes: w.notes };
}

const linesOf = (type: Kind, r: Row) => r.items.map((x) => writeItem(type, x)).filter(Boolean);
const write = (type: Kind, rows: Row[]) =>
  type === "workout" ? writeWeek({ days: rows.map((r) => r.title), exercises: rows.map((r) => linesOf(type, r)), notes: "" }) : writeDiet({ meals: rows.map((r) => linesOf(type, r)), notes: "" });

type Start = { name: string; content: string };
/** Where a plan begins: a sample, the trainer's own, another client's, or nothing. */
function StartFrom({ type, mine, others, begin, close, empty }: { type: Kind; mine: ReadyPlan[]; others: OtherPlan[]; begin: (from: Start) => void; close: () => void; empty: boolean }) {
  const [busy, run] = useTransition();
  const list = (plans: ReadyPlan[], own?: boolean) => (
    <ul className="plready">{plans.map((p) => (
      <li key={p.id}><button type="button" onClick={() => begin(p)}><b>{p.name}</b>{p.about && <span>{p.about}</span>}</button>
        {own && <button type="button" className="tlink" disabled={busy} aria-label={`Remove ${p.name}`} onClick={() => window.confirm(`Remove "${p.name}" from your ready-made plans? No client's plan changes.`) && run(async () => { toast((await removeTemplate(p.id))!.message); })}>Remove</button>}
      </li>
    ))}</ul>
  );
  return (
    <div className="plstart" role="group" aria-label="Start from">
      <div className="pl"><h2 className="cn">Pick a plan to start from</h2><button type="button" className="tlink" onClick={close}>{empty ? "Start from blank" : "Cancel"}</button></div>
      {mine.length > 0 && <><h3>Yours</h3>{list(mine, true)}</>}
      <h3>Ready-made</h3>
      {list(readyPlans.filter((p) => p.type === type))}
      <p className="note2">These are samples. An LMF trainer has to approve them before members use them. Check the client&apos;s health conditions{type === "diet" && " and allergies"} first.</p>
      {others.length > 0 && (
        <div className="fld"><label htmlFor={`${type}-copy`}>Another client&apos;s plan</label>
          <select className="inp" id={`${type}-copy`} value="" onChange={(e) => { const o = others.find((x) => x.id === e.target.value); if (o) begin({ name: `${o.name}'s plan`, content: o.content }); }}>
            <option value="">Choose a client</option>
            {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}

/** Keeps the plan on screen for the next client. */
function KeepPlan({ type, content }: { type: Kind; content: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const save = () => run(async () => {
    const r = (await saveTemplate(type, name, content))!;
    setError(r.ok ? "" : r.message);
    if (r.ok) { toast(r.message); setOpen(false); setName(""); }
  });
  if (!open) return <button type="button" className="tlink" onClick={() => setOpen(true)}>Save as ready-made for other clients</button>;
  return (
    <div className="fld plkeep"><label htmlFor={`${type}-keep`}>Name this ready-made plan</label>
      <div><input className="inp" id={`${type}-keep`} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} placeholder="Beginner, 3 days, knee friendly" /><button type="button" className="pill" disabled={busy} onClick={save}>Save ready-made</button></div>
      <p className="note2">Only you see it. Do not use a client&apos;s name. Notes are not copied.</p>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

/** One plan: a short list of days or meals, and only the chosen one open for typing. */
function PlanForm({ type, plan, mine, others, action, first, now }: { type: Kind; plan: WorkoutPlan | null; mine: ReadyPlan[]; others: OtherPlan[]; action: PortalAction; first: string; now: string }) {
  const t = words[type];
  const [saved] = useState(() => read(type, plan?.content ?? ""));
  const [rows, setRows] = useState(saved.rows);
  const [notes, setNotes] = useState(saved.notes);
  const [open, setOpen] = useState(-1);
  const [start, setStart] = useState(!saved.rows.some((r) => r.title || r.items.length) && !plan?.file_path);
  const [from, setFrom] = useState("");
  const [file, setFile] = useState(false);
  const changed = file || notes !== saved.notes || write(type, rows) !== write(type, saved.rows);
  const set = (i: number, part: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...part } : r)));
  const nth = plan && type === "workout" ? planWeek(plan.starts_on, now) : 0;
  const due = nth > planWeeks;
  const empty = !rows.some((r) => r.title || r.items.length);
  const begin = (p: Start) => {
    if (!empty && !window.confirm(`Replace what is here with "${p.name}"? ${first} sees it only after you save.`)) return;
    setRows(read(type, p.content).rows);
    setFrom(p.name);
    setStart(false);
    setOpen(-1);
  };
  const about = (r: Row) => {
    const lines = linesOf(type, r);
    if (type === "diet") return lines.join(", ");
    return [r.title.trim() || (lines.length ? "Workout" : ""), lines.length && `${lines.length} ${lines.length === 1 ? "exercise" : "exercises"}`].filter(Boolean).join(", ");
  };
  const renew = <button className={`pill ${due ? "red" : ""}`} name="new_plan" value="yes">{due ? `Start the next ${planWeeks} weeks` : `Save as a new ${planWeeks}-week plan`}</button>;
  return (
    <ActionForm action={action} className="pled" label={`${t.name} plan`}>
      {type === "workout" && plan && <p className="soft">{due ? `The ${planWeeks} weeks are over. Change what you need, then start the next ${planWeeks} weeks.` : `Week ${nth} of ${planWeeks}.`}</p>}
      {start ? <StartFrom type={type} mine={mine} others={others} begin={begin} close={() => setStart(false)} empty={empty} />
        : <p className="plfrom">{from && <span>“{from}” is filled in. Change what you need, then save.</span>}<button type="button" className="tlink" onClick={() => setStart(true)}>{empty ? "Pick a ready-made plan" : "Use a different plan"}</button></p>}
      <ul className="plrows" hidden={start && empty} onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
        {rows.map((r, i) => {
          const [name, key, id] = [t.rows[i], t.keys[i], `${type}-${i}`];
          return (
            <li key={key}>
              <button type="button" aria-expanded={open === i} aria-controls={id} onClick={() => setOpen(open === i ? -1 : i)}>
                <b>{name}</b><span className={about(r) ? "" : "none"}>{about(r) || t.empty}</span><em aria-hidden="true">{open === i ? "Close" : about(r) ? "Edit" : "Add"}</em>
              </button>
              <div id={id} hidden={open !== i}>
                {type === "workout" && <div className="fld"><label htmlFor={`${id}-t`}>What is {name} for?</label><input className="inp" id={`${id}-t`} name={key} maxLength={300} value={r.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Lower, heavy" /></div>}
                <input type="hidden" name={type === "workout" ? `${key}-exercises` : key} value={linesOf(type, r).join("\n")} />
                {open === i && <PlanItems type={type} place={name} items={r.items} change={(items) => set(i, { items })} />}
                {about(r) && <button type="button" className="tlink" onClick={() => set(i, { title: "", items: [] })}>{type === "workout" ? "Make it a rest day" : "Clear this meal"}</button>}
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
        {changed && <span>Not saved</span>}
      </div>
      {nth > 0 && !due && <div><p className="note2">Changing the whole plan? This starts again at week 1.</p>{renew}</div>}
      {!empty && <KeepPlan type={type} content={write(type, rows)} />}
    </ActionForm>
  );
}

/** Both forms stay on the page, so switching between them loses nothing. */
export function PlanEditor({ plans, mine, others, actions, first, now, view }: { plans: Plans; mine: ReadyPlan[]; others: OtherPlan[]; actions: Record<Kind, PortalAction>; first: string; now: string; view: Kind }) {
  const [tab, setTab] = useState(view);
  return (
    <>
      <div className="segs" role="group" aria-label="Plan">
        {(["workout", "diet"] as const).map((k) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{words[k].name}</button>)}
      </div>
      {(["workout", "diet"] as const).map((k) => (
        <section className="panel card mt plpan" key={k} hidden={tab !== k}>
          <PlanForm key={plans[k]?.updated_at} type={k} plan={plans[k]} mine={mine.filter((m) => m.type === k)} others={others.filter((o) => o.type === k)} action={actions[k]} first={first} now={now} />
        </section>
      ))}
    </>
  );
}
