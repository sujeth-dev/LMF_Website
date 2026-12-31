"use client";
import { useRef, useState } from "react";
import { exerciseList, foodList } from "@/lib/plan-library";
import { exerciseLines, readItem, type PlanItem } from "@/lib/week-plan";

type Kind = "workout" | "diet";
export type Item = PlanItem & { id: number };
let last = 0;
export const newItem = (type: Kind, line: string): Item => ({ ...readItem(type, line), id: ++last });

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The exercises of a day or the foods of a meal. Everything here is picked or tapped; typing is the last resort. */
export function PlanItems({ type, place, items, change }: { type: Kind; place: string; items: Item[]; change: (items: Item[]) => void }) {
  const [adding, setAdding] = useState(items.length === 0);
  const thing = type === "workout" ? "exercise" : "food";
  const set = (id: number, part: Partial<Item>) => change(items.map((x) => (x.id === id ? { ...x, ...part } : x)));
  const move = (i: number, by: number) => { const next = [...items]; next.splice(i + by, 0, ...next.splice(i, 1)); change(next); };
  return (
    <div className="pits">
      {items.length > 0 && (
        <ol aria-label={`${place} ${thing}s`}>
          {items.map((x, i) => (
            <li key={x.id} className={type}>
              <input className="pin" aria-label={`${thing === "food" ? "Food" : "Exercise"} ${i + 1}`} value={x.name} onChange={(e) => set(x.id, { name: e.target.value })} />
              <span className="pamt">
                {type === "workout" && <><select className="inp" aria-label={`Sets of ${x.name}`} value={x.sets} onChange={(e) => set(x.id, { sets: e.target.value })}><option value="">No sets</option>{[...new Set([...Array(10)].map((_, n) => String(n + 1)).concat(x.sets).filter(Boolean))].map((n) => <option key={n} value={n}>{n} {n === "1" ? "set" : "sets"}</option>)}</select>{x.sets && <i>x</i>}</>}
                <input className="inp" aria-label={`${type === "workout" ? "Reps or time" : "Amount"} of ${x.name}`} value={x.amount} maxLength={30} onChange={(e) => set(x.id, { amount: e.target.value })} placeholder={type === "workout" ? "10" : "Amount"} />
              </span>
              <span className="pmv">
                <button type="button" disabled={!i} aria-label={`Move ${x.name} up`} onClick={() => move(i, -1)}>↑</button>
                <button type="button" disabled={i === items.length - 1} aria-label={`Move ${x.name} down`} onClick={() => move(i, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${x.name}`} onClick={() => change(items.filter((y) => y.id !== x.id))}>×</button>
              </span>
            </li>
          ))}
        </ol>
      )}
      {adding ? <Picker type={type} thing={thing} items={items} add={(lines) => change([...items, ...lines.map((l) => newItem(type, l))])} close={() => setAdding(false)} />
        : <button type="button" className="pill sm" onClick={() => setAdding(true)}>Add {thing}</button>}
    </div>
  );
}

function Picker({ type, thing, items, add, close }: { type: Kind; thing: string; items: Item[]; add: (lines: string[]) => void; close: () => void }) {
  const list = type === "workout" ? exerciseList : foodList;
  const [group, setGroup] = useState(Object.keys(list)[0]);
  const [text, setText] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const typed = text.trim();
  const found = typed ? Object.values(list).flat().filter(([n]) => typed.toLowerCase().split(/\s+/).every((w) => n.toLowerCase().includes(w))) : list[group];
  const line = ([name, amount]: [string, string]) => (type === "workout" ? `${name} ${amount}` : `${amount} ${name}`);
  const pick = (lines: string[]) => { add(lines); setText(""); };
  return (
    <div className="ppick" role="group" aria-label={`Add ${thing}`}>
      <input
        ref={box} className="inp" type="search" aria-label={`Search ${thing}s or type your own`} placeholder={`Search ${thing}s or type your own`} maxLength={120} value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && typed) pick([found[0] ? line(found[0]) : typed]); }}
        // A list copied from a message or a note goes in line by line.
        onPaste={(e) => { const lines = exerciseLines(e.clipboardData.getData("text")); if (lines.length > 1) { e.preventDefault(); pick(lines.map((l) => l.slice(0, 120))); } }}
      />
      {!typed && <div className="pgrp" role="group" aria-label="Show">{Object.keys(list).map((g) => <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>}
      <div className="pfound">
        {found.map((f) => {
          const has = items.some((x) => same(x.name, f[0]));
          return <button key={f[0]} type="button" className={has ? "has" : ""} onClick={() => pick([line(f)])}><b>{f[0]}</b><span>{f[1]}{has && ", added"}</span></button>;
        })}
        {typed && !found.some(([n]) => same(n, typed)) && <button type="button" onClick={() => { pick([typed]); box.current?.focus(); }}><b>Add “{typed}”</b><span>Your own</span></button>}
      </div>
      <button type="button" className="tlink" onClick={close}>Close the list</button>
    </div>
  );
}
