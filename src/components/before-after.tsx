"use client";
import { useState } from "react";

/** Drag to compare. Real photos need the member's written consent. */
export function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="ba card" style={{ "--pos": `${pos}%` } as React.CSSProperties}>
      <div className="side before"><b>Before</b>{before}</div>
      <div className="side after"><b>After</b>{after}</div>
      <span className="handle" aria-hidden="true" />
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Drag to compare the before and after photos" />
    </div>
  );
}
