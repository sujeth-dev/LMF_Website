// Small shared pieces of the v5 design.
import { WayTag, type Way } from "./way";

export function Tape({ words, reverse }: { words: string[]; reverse?: boolean }) {
  if (!words.length) return null;
  return (
    <div className={`tape${reverse ? " rev" : ""}`} aria-hidden="true">
      <div className="t">
        <span className="run">{`${words.join(" • ")} • `.repeat(words.length < 5 ? 10 : 6)}</span>
      </div>
    </div>
  );
}

export function PlateEdge({ variant }: { variant?: "to-social" | "flip" }) {
  return (
    <div className={`pedge${variant ? ` ${variant}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 1200 96" preserveAspectRatio="none">
        <path className="pf" d="M0 96V62H520Q548 62 556 46L568 22Q576 6 604 6H1200V96Z" />
        {variant !== "flip" && (
          <path d="M0 50H508Q536 50 544 34L556 10Q560 2 572 0" fill="none" stroke="#9AA1A9" strokeOpacity=".45" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        )}
        <path d="M0 62H520Q548 62 556 46L568 22Q576 6 604 6H1200" fill="none" stroke="#E2241F" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

export const Icon = ({ name, tone = "white" }: { name: string; tone?: "white" | "red" }) => (
  <img src={`/brand/icons/${tone}/${name}.svg`} alt="" width="24" height="24" />
);

/** "Two branches." over "One standard." style headings: one entry per line. */
export const Lines = ({ of }: { of: string[] }) => (
  <>{of.map((line, i) => <span key={line}>{i > 0 && <> <br /></>}{line}</span>)}</>
);

/** The useful half of a page heading: two or three short facts beside the title. */
export function HeroFacts({ facts }: { facts: (false | null | undefined | "" | { value: React.ReactNode; label: string })[] }) {
  const known = facts.filter((f) => !!f);
  if (!known.length) return null;
  return (
    <div className="hfacts">
      {known.map((f) => <div key={f.label}><b>{f.value}</b> <span>{f.label}</span></div>)}
    </div>
  );
}

export function PageHero({ crumb, title, lead, sub, children, aside, way, photo, below }: {
  crumb: React.ReactNode;
  title: string[];
  lead?: string;
  sub?: string;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  way?: Way;
  /** A photo behind the heading that fades in under the text and out into the next section. */
  photo?: { of: "dumbbells" | "kettlebells"; label: string };
  below?: React.ReactNode;
}) {
  const text = (
    <div>
      <div className="crumb">{crumb}</div>
      {way && <WayTag way={way} />}
      <h1><Lines of={title} /><i>.</i></h1>
      {lead && <p className="lead">{lead}</p>}
      {sub && <p className="sub">{sub}</p>}
      {children}
    </div>
  );
  return (
    <header className={`phero${photo ? " blend" : ""}`} id="top">
      {photo && <div className={`hero-photo ${photo.of}`} role="img" aria-label={photo.label} />}
      <div className={`wrap${aside ? " grid2" : ""}`}>{text}{aside}</div>
      {below}
    </header>
  );
}
