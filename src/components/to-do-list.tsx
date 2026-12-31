"use client";
import Link from "next/link";
import { startTransition, useEffect, useState } from "react";
import type { TaskGroup } from "@/lib/to-do";
import { plural } from "@/lib/format";

const few = 5;

/** The first task left has the only red button. Messages are ticked off on this device, because WhatsApp does not tell us. */
export function ToDoList({ groups }: { groups: TaskGroup[] }) {
  const [sent, setSent] = useState<string[]>([]);
  const [all, setAll] = useState<string[]>([]);
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem("lmf-messaged") ?? "[]");
      if (Array.isArray(kept)) startTransition(() => setSent(kept));
    } catch { /* No storage: ticks last until the page closes. */ }
  }, []);
  const mark = (key: string, on: boolean) => {
    const next = on ? [...sent.filter((k) => k !== key), key].slice(-300) : sent.filter((k) => k !== key);
    setSent(next);
    try { localStorage.setItem("lmf-messaged", JSON.stringify(next)); } catch { /* As above. */ }
  };
  const left = groups.flatMap((g) => g.tasks).filter((t) => !sent.includes(t.key));
  return (
    <>
      <p className="tdsum" role="status">{left.length ? `${plural(left.length, "thing")} to do. Start at the top.` : "Nothing left to do. New tasks show here."}</p>
      {groups.map((g) => (
        <section className="panel card tdg" key={g.title}>
          <h2>{g.title}<span>{g.tasks.filter((t) => !sent.includes(t.key)).length || "Done"}</span></h2>
          <ul>
            {(all.includes(g.title) ? g.tasks : g.tasks.slice(0, few)).map((t) => {
              const done = sent.includes(t.key);
              const look = `pill sm ${t.key === left[0]?.key ? "red" : ""}`;
              return (
                <li key={t.key} className={done ? "done" : ""}>
                  <div><Link href={`/trainer/clients/${t.client}`}>{t.name}</Link><span>{done ? "Messaged" : t.why}</span></div>
                  {done ? <button type="button" className="tlink" onClick={() => mark(t.key, false)}>Undo<span className="sr"> for {t.name}</span></button>
                    : t.message ? <a className={look} href={t.href} target="_blank" rel="noreferrer" onClick={() => mark(t.key, true)}>{t.label}<span className="sr"> {t.name} on WhatsApp</span></a>
                    : <Link className={look} href={t.href}>{t.label}<span className="sr"> {t.name}</span></Link>}
                </li>
              );
            })}
          </ul>
          {g.tasks.length > few && !all.includes(g.title) && <button type="button" className="tlink" onClick={() => setAll([...all, g.title])}>Show all {g.tasks.length}</button>}
        </section>
      ))}
    </>
  );
}
