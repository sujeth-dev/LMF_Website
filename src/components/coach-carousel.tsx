"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Trainer } from "@/lib/data/types";

type Props = { trainers: Trainer[]; branches: { id: string; name: string }[]; children: React.ReactNode };
const pad = (n: number) => String(n).padStart(2, "0");

/** Trainer carousel from v5: swipe, arrows, branch filter, and a slow auto-advance. */
export function CoachCarousel({ trainers, branches, children }: Props) {
  const [branch, setBranch] = useState<string | null>(null);
  const [shown, setShown] = useState(1);
  const track = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const list = branch ? trainers.filter((t) => t.branch_id === branch) : trainers;

  const step = () => (track.current?.querySelector(".coach")?.getBoundingClientRect().width ?? 282) + 18;
  const atEnd = (el: HTMLElement) => el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
  const next = useCallback(() => {
    const el = track.current;
    if (!el) return;
    if (atEnd(el)) el.scrollTo({ left: 0 });
    else el.scrollBy({ left: step() });
  }, []);
  const onScroll = () => {
    const el = track.current;
    if (el) setShown(atEnd(el) ? list.length : Math.min(list.length, Math.round(el.scrollLeft / step()) + 1));
  };

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!paused.current && !document.hidden) next();
    }, 3200);
    return () => clearInterval(t);
  }, [next]);

  const pick = (id: string | null) => {
    setBranch(id);
    setShown(1);
    track.current?.scrollTo({ left: 0 });
  };
  const hold = () => { paused.current = true; };
  const release = () => { paused.current = false; };

  return (
    <section className="coaches" id="coaches" onPointerEnter={hold} onPointerLeave={release} onFocus={hold} onBlur={release}>
      <div className="sband steel">
        <div className="wrap chd">
          <div>{children}</div>
          {branches.length > 1 && (
            <div className="filters" role="group" aria-label="Filter trainers by branch">
              <button className="chip" type="button" aria-pressed={!branch} onClick={() => pick(null)}>
                All · {trainers.length}
              </button>
              {branches.map((b) => (
                <button key={b.id} className="chip" type="button" aria-pressed={branch === b.id} onClick={() => pick(b.id)}>
                  {b.name} · {trainers.filter((t) => t.branch_id === b.id).length}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="track lift" ref={track} tabIndex={0} role="region" aria-label="Trainers, swipe or use the arrows" onScroll={onScroll}>
        {list.map((t, i) => (
          <article key={t.id} className={`coach card${i === 0 ? " on" : ""}`}>
            <div className="ph" style={t.photo_path ? { background: `url(${t.photo_path}) center/cover` } : undefined}>
              {!t.photo_path && "[ Photo ]"}
              {t.is_manager && <span className="chip red">Fitness manager</span>}
            </div>
            <div className="in">
              <h3>{t.display_name}</h3>
              <span>{t.title}</span>
              <div className="yrs">{t.years_experience ?? "–"}<small>YRS EXP</small></div>
              <div className="tags">{t.specialisms.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            </div>
          </article>
        ))}
      </div>
      <div className="wrap cbar">
        <div className="bar" aria-hidden="true"><i style={{ width: `${(shown / Math.max(1, list.length)) * 100}%` }} /></div>
        <span className="ct">{pad(shown)} / {pad(list.length)} · SWIPE</span>
        <div className="arrows">
          <button className="prev" type="button" aria-label="Previous trainer" onClick={() => track.current?.scrollBy({ left: -step() })}>
            <img src="/brand/icons/white/arrow.svg" alt="" />
          </button>
          <button type="button" aria-label="Next trainer" onClick={next}><img src="/brand/icons/white/arrow.svg" alt="" /></button>
        </div>
      </div>
    </section>
  );
}
