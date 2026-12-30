import Link from "next/link";
import type { Program } from "@/content/programs";

export const ProgramCards = ({ programs }: { programs: Program[] }) => (
  <div className="p5 swipe">
    {programs.map((p, i) => (
      <article className="card" key={p.slug}>
        <b>{String(i + 1).padStart(2, "0")}</b><small>{p.tag}</small><h3>{p.name}</h3><p>{p.summary}</p>
        <Link href={`/programs/${p.slug}`} aria-label={`View program: ${p.name}`}>View program →</Link>
      </article>
    ))}
  </div>
);
