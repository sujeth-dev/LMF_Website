import { initials, kg, longDate, shortDate, reviewResults } from "@/lib/format";
import type { CheckIn, ClientRow, Review, WorkoutPlan } from "@/lib/portal";

export function Top({ small, title, children }: { small: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="top">
      <div className="qd"><small>{small}</small><h1>{title}</h1></div>
      {children && <div className="acts">{children}</div>}
    </div>
  );
}

export const Avatar = ({ name, large }: { name: string; large?: boolean }) => <span className={`av ${large ? "lg" : ""}`} aria-hidden="true">{initials(name)}</span>;

const words = { active: "Active", paused: "Paused", ended: "Ended", no_plan: "No plan yet", inactive: "Deactivated" };
export function ClientStatus({ client: c }: { client: ClientRow }) {
  if (c.status === "active" && c.days_left <= 7) return <span className="st warn">{c.days_left === 0 ? "Ends today" : `Ends in ${c.days_left} ${c.days_left === 1 ? "day" : "days"}`}</span>;
  return <span className={`st ${{ active: "on", paused: "out", ended: "ghost", no_plan: "out", inactive: "ghost" }[c.status]}`}>{words[c.status]}</span>;
}

/** Links that look like tabs, so a view can be shared and the back button works. */
export function Tabs({ label, items }: { label: string; items: { href: string; text: string; on: boolean }[] }) {
  return (
    <nav className="segs" aria-label={label}>
      {items.map((i) => <a key={i.href} href={i.href} aria-current={i.on ? "page" : undefined}>{i.text}</a>)}
    </nav>
  );
}

export function Bars({ label, items, format = String }: { label: string; items: { name: string; value: number }[]; format?: (n: number) => string }) {
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="chart" role="img" aria-label={`${label}: ${items.map((i) => `${i.name} ${format(i.value)}`).join(", ")}`}>
      <div className="y"><span>{format(top)}</span><span>0</span></div>
      <div className="cols">
        {items.map((i, n) => (
          <div key={i.name} className={n === items.length - 1 ? "cur" : ""} title={`${i.name}: ${format(i.value)}`}><i style={{ height: `${(i.value / top) * 100}%` }} /><span>{i.name}</span></div>
        ))}
      </div>
    </div>
  );
}

/** Weight over time. Starts at the profile weight, so the line matches the figures beside it. */
export function WeightChart({ start, checkIns }: { start: number | null; checkIns: CheckIn[] }) {
  const points = [...checkIns].reverse().slice(-16).map((c) => ({ name: shortDate(c.week_start), kg: c.weight_kg }));
  if (start !== null && checkIns.length <= 16) points.unshift({ name: "Start", kg: start });
  if (points.length < 2) return <p className="note2">The chart starts with the first check-in.</p>;
  const low = Math.floor(Math.min(...points.map((p) => p.kg)) - 1);
  const high = Math.ceil(Math.max(...points.map((p) => p.kg)) + 1);
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (v: number) => 100 - ((v - low) / (high - low)) * 100;
  return (
    <figure className="wchart" role="img" aria-label={`Weight: ${points.map((p) => `${p.name} ${kg(p.kg)}`).join(", ")}`}>
      <div className="wy"><span>{high} kg</span><span>{low} kg</span></div>
      <div className="wplot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points.map((p, i) => `${x(i)},${y(p.kg)}`).join(" ")} />
        </svg>
        {points.map((p, i) => <i key={i} className={i === points.length - 1 ? "cur" : ""} style={{ left: `${x(i)}%`, top: `${y(p.kg)}%` }} title={`${p.name}: ${kg(p.kg)}`} />)}
      </div>
      <div className="wx"><span>{points[0].name}</span><span>{points.at(-1)!.name}</span></div>
    </figure>
  );
}

/** The weight line with nothing on it but where it began and where it is now. */
export function WeightSpark({ values }: { values: number[] }) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const at = values.map((v, i) => [(i / (values.length - 1)) * 100, 100 - ((v - low) / (high - low || 1)) * 100]);
  return (
    <div className="spark" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={at.map((p) => p.join(",")).join(" ")} /></svg>
      <i style={{ left: "100%", top: `${at.at(-1)![1]}%` }} />
    </div>
  );
}

export function PlanFile({ plan }: { plan: WorkoutPlan }) {
  return plan.file_path ? <a className="pill sm" href={`/files/${plan.file_path}`} target="_blank" rel="noreferrer">Open the file</a> : null;
}

export function CheckInDetail({ checkIn: c, review }: { checkIn: CheckIn; review?: Review }) {
  return (
    <div className="cin">
      {c.photo_path && <a href={`/files/${c.photo_path}`} target="_blank" rel="noreferrer"><img src={`/files/${c.photo_path}`} alt={`Progress photo, week of ${longDate(c.week_start)}`} loading="lazy" /></a>}
      <div>
        <b>{kg(c.weight_kg)}</b>
        <small>Week of {longDate(c.week_start)}{c.entered_by === "trainer" ? " · entered by the trainer" : ""}</small>
        {c.note && <p>{c.note}</p>}
        {review?.note && <p>Private note: {review.note}</p>}
        <small>{review ? reviewResults[review.result] : c.reviewed_at ? "Reviewed" : "To review"}</small>
      </div>
    </div>
  );
}
