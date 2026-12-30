"use client";
import { startTransition, useEffect, useState } from "react";

/** The day's meals. Ticks are for the member's own use: they stay on the phone and clear the next day. */
export function MealList({ meals, day }: { meals: { name: string; items: string[] }[]; day: string }) {
  const [had, set] = useState<string[]>([]);
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem("lmf-meals") ?? "null");
      if (kept?.day === day && Array.isArray(kept.had)) startTransition(() => set(kept.had));
    } catch { /* No storage: ticks last until the page closes. */ }
  }, [day]);
  const tick = (name: string) => {
    const next = had.includes(name) ? had.filter((x) => x !== name) : [...had, name];
    set(next);
    try { localStorage.setItem("lmf-meals", JSON.stringify({ day, had: next })); } catch { /* As above. */ }
  };
  const count = meals.filter((m) => had.includes(m.name)).length;
  return (
    <>
      <div className="wksh"><div><h2>Today&apos;s meals.</h2><span>Tick them as you go. The ticks are just for you and clear tomorrow.</span></div><p><b>{count} of {meals.length}</b><span>eaten</span></p></div>
      <ol className="meals">
        {meals.map((m) => (
          <li key={m.name} className={`card ${had.includes(m.name) ? "had" : ""}`}>
            <label><input type="checkbox" className="ck" checked={had.includes(m.name)} onChange={() => tick(m.name)} /><b>{m.name}</b></label>
            <ul>{m.items.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </li>
        ))}
      </ol>
    </>
  );
}
