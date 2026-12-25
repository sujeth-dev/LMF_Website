"use client";
import { useSyncExternalStore } from "react";
import { clock, isOpen } from "@/lib/format";

const everyMinute = (tick: () => void) => {
  const t = setInterval(tick, 60_000);
  return () => clearInterval(t);
};

/** Compares the branch hours with the time in India. The server shows hours only. */
export function OpenNow({ opens, closes }: { opens: string; closes: string }) {
  const state = useSyncExternalStore(
    everyMinute,
    () => (isOpen(opens, closes, new Date()) ? "Open now" : "Closed now"),
    () => "Open daily",
  );
  return <span className="open">{state} · {clock(opens)} – {clock(closes)}</span>;
}
