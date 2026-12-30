"use client";
import { useState } from "react";
import { kg, longDate, shortDate } from "@/lib/format";
import type { CheckIn } from "@/lib/portal";

/** The weight line and the check-ins are one thing: choose a point to read that week. `checkIns` are newest first. */
export function CheckInStory({ start, checkIns }: { start: number | null; checkIns: CheckIn[] }) {
  const list = [...checkIns].reverse();
  const [at, setAt] = useState(list.length - 1);
  const c = list[at];
  const base = start ?? list[0].weight_kg;
  const values = [base, ...list.map((x) => x.weight_kg)];
  const [low, high] = [Math.floor(Math.min(...values) - 1), Math.ceil(Math.max(...values) + 1)];
  const x = (i: number) => (list.length === 1 ? 50 : (i / (list.length - 1)) * 100);
  const y = (v: number) => 100 - ((v - low) / (high - low)) * 100;
  const change = Number((c.weight_kg - (at ? list[at - 1].weight_kg : base)).toFixed(1));
  const photos = list.filter((p) => p.photo_path);
  const picture = (p: CheckIn) => <a href={`/files/${p.photo_path}`} target="_blank" rel="noreferrer"><img src={`/files/${p.photo_path}`} alt={`Progress photo, week of ${longDate(p.week_start)}`} loading="lazy" /></a>;
  return (
    <>
      <div className="stgraph">
        <div className="stplot" role="group" aria-label="Weight at each check-in">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={list.map((p, i) => `${x(i)},${y(p.weight_kg)}`).join(" ")} />
          </svg>
          {list.map((p, i) => (
            <button key={p.id} type="button" aria-pressed={i === at} aria-label={`Week of ${shortDate(p.week_start)}, ${kg(p.weight_kg)}`} title={`${shortDate(p.week_start)}: ${kg(p.weight_kg)}`}
              style={{ left: `${x(i)}%`, width: `min(44px, ${100 / Math.max(1, list.length - 1)}%)` }} onClick={() => setAt(i)}><i style={{ top: `${y(p.weight_kg)}%` }} /></button>
          ))}
        </div>
      </div>
      <div className="stweek" aria-live="polite">
        {c.photo_path && picture(c)}
        <div>
          <div className="stnav">
            <button type="button" aria-label="Earlier check-in" disabled={at === 0} onClick={() => setAt(at - 1)}>‹</button>
            <span>Week of {longDate(c.week_start)}</span>
            <button type="button" aria-label="Later check-in" disabled={at === list.length - 1} onClick={() => setAt(at + 1)}>›</button>
          </div>
          <p className="stkg"><b>{kg(c.weight_kg)}</b><span>{change === 0 ? "Same as last time" : `${kg(Math.abs(change))} ${change < 0 ? "less" : "more"} than ${at ? "last time" : "at the start"}`}</span></p>
          {c.note && <p className="stnote"><small>You wrote</small>{c.note}</p>}
          {c.trainer_note && <p className="stnote coach"><small>Your trainer replied</small>{c.trainer_note}</p>}
          {!c.trainer_note && <p className="note2">{c.reviewed_at ? "Your trainer has seen this." : "Your trainer has not replied yet."}</p>}
        </div>
      </div>
      {photos.length > 1 && (
        <div className="stpair">
          <h3>First and latest photo</h3>
          {[photos[0], photos.at(-1)!].map((p) => <figure key={p.id}>{picture(p)}<figcaption><b>{shortDate(p.week_start)}</b>{kg(p.weight_kg)}</figcaption></figure>)}
        </div>
      )}
    </>
  );
}
