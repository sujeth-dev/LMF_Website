"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ActionForm } from "./action-form";
import type { ActionState } from "@/lib/action-state";
import { kg, longDate, plural, shortDate } from "@/lib/format";

export type Waiting = {
  id: string; clientId: string; name: string; goal: string | null; week: string; weight: number; note: string; byTrainer: boolean;
  last: number | null; start: number | null; photo: string | null; lastPhoto: { path: string; week: string } | null; lastReply: string | null; workouts: number;
};

/** Tapped into the reply box, where the trainer can still change them. */
const quick = ["Good week. Keep going.", "Well done on finishing your workouts.", "Same plan next week.", "Try a little more weight on your main lifts next week.", "Drink more water and sleep at least 7 hours.", "Please add a photo next time.", "I will call you this week to talk about it."];

const change = (now: number, then: number) => {
  const d = Number((now - then).toFixed(1));
  return d === 0 ? "Same" : `${kg(Math.abs(d))} ${d < 0 ? "down" : "up"}`;
};

/** One check-in at a time, oldest first. Finishing one opens the next. */
export function ReviewQueue({ list, first, review }: { list: Waiting[]; first?: string; review: (id: string, previous: ActionState, form: FormData) => Promise<ActionState> }) {
  const [picked, setPicked] = useState(() => Math.max(0, list.findIndex((w) => w.clientId === first)));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const at = Math.min(picked, list.length - 1);
  const c = list[at];
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(c?.id);
  useEffect(() => {
    if (shown.current === c?.id) return;
    shown.current = c?.id;
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest("section")?.scrollIntoView({ block: "nearest" });
  }, [c?.id]);
  if (!c) return <section className="panel card"><h2 className="rvh" ref={heading} tabIndex={-1}>All done.</h2><p className="soft">Every check-in has been answered. New ones show here.</p></section>;
  const text = drafts[c.id] ?? "";
  const write = (t: string) => setDrafts({ ...drafts, [c.id]: t });
  const name = c.name.split(" ")[0];
  const photo = (path: string, label: string) => <figure><a href={`/files/${path}`} target="_blank" rel="noreferrer"><img src={`/files/${path}`} alt={`${c.name}, ${label}`} /></a><figcaption>{label}</figcaption></figure>;
  return (
    <div className="rv">
      {list.length > 1 && (
        <ul className="rvlist" aria-label="Waiting">
          {list.map((w, i) => <li key={w.id}><button type="button" aria-pressed={i === at} onClick={() => setPicked(i)}><b>{w.name}</b><span>Week of {shortDate(w.week)}</span></button></li>)}
        </ul>
      )}
      <section className="panel card" key={c.id}>
        <div className="rvtop">
          <div><h2 className="rvh" ref={heading} tabIndex={-1}>{c.name}</h2><p>Week of {longDate(c.week)}{c.goal && `. Goal: ${c.goal}`}{c.byTrainer && ". Added by you"}</p></div>
          <Link className="tlink" href={`/trainer/clients/${c.clientId}`}>View client</Link>
        </div>
        <dl className="rvfacts">
          <div><dt>Weight</dt><dd>{kg(c.weight)}</dd></div>
          {c.last !== null && <div><dt>Since last check-in</dt><dd>{change(c.weight, c.last)}</dd></div>}
          {c.start !== null && <div><dt>Since the start</dt><dd>{change(c.weight, c.start)}</dd></div>}
          <div><dt>Workouts that week</dt><dd>{c.workouts || "None saved"}</dd></div>
        </dl>
        {(c.note || c.lastReply) && (
          <div className="rvtalk">
            {c.lastReply && <p className="stnote coach"><small>Your last reply</small>{c.lastReply}</p>}
            {c.note && <p className="stnote"><small>{name} wrote</small>{c.note}</p>}
          </div>
        )}
        {c.photo && <div className="rvpics">{c.lastPhoto && photo(c.lastPhoto.path, `Week of ${shortDate(c.lastPhoto.week)}`)}{photo(c.photo, c.lastPhoto ? "This check-in" : "Photo")}</div>}
        <ActionForm action={review.bind(null, c.id)} className="rvform" label={`Reply to ${c.name}`}>
          <div className="fld"><label htmlFor="reply">Reply to {name} (optional)</label><textarea className="inp" id="reply" name="trainer_note" rows={3} maxLength={1000} value={text} onChange={(e) => write(e.target.value)} /></div>
          <div className="pgrp" role="group" aria-label="Quick replies">{quick.filter((q) => !text.includes(q)).map((q) => <button key={q} type="button" onClick={() => write(`${text.trim()} ${q}`.trim())}>{q}</button>)}</div>
          <div className="rvend">
            <button className="pill red">{text.trim() ? "Send reply" : "Mark done, no reply"}</button>
            {list.length > 1 && <button type="button" className="tlink" onClick={() => setPicked((at + 1) % list.length)}>Skip for now</button>}
            <Link className="tlink" href={`/trainer/plans?client=${c.clientId}`}>Change the plan</Link>
          </div>
          {list.length > 1 && <p className="note2">{plural(list.length - 1, "more check-in", "more check-ins")} after this one.</p>}
        </ActionForm>
      </section>
    </div>
  );
}
