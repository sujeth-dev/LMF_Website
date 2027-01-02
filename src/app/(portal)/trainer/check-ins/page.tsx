import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { kg, longDate, reviewResults, shortDate } from "@/lib/format";
import { getClients, getReviews, hasPlan, must, portalDb, recentWeeks, type CheckIn } from "@/lib/portal";
import { addCheckIn, reviewCheckIn } from "@/lib/trainer-actions";

export const metadata: Metadata = { title: "Check-ins" };

const change = (now: number, then: number) => {
  const d = Number((now - then).toFixed(1));
  return d === 0 ? "No change" : `${kg(Math.abs(d))} ${d < 0 ? "down" : "up"}`;
};

/** One check-in, with what the trainer needs to decide. */
async function Review({ checkIn: c }: { checkIn: CheckIn }) {
  const db = await portalDb();
  const [clients, before, logs, reviews] = await Promise.all([
    getClients(),
    must<CheckIn[]>(db.from("check_ins").select("*").eq("client_id", c.client_id).lt("week_start", c.week_start).order("week_start", { ascending: false }).limit(12)),
    must<{ day: number }[]>(db.from("workout_logs").select("day").eq("client_id", c.client_id).eq("week_start", c.week_start)),
    getReviews(c.client_id),
  ]);
  const client = clients.find((x) => x.id === c.client_id);
  const name = client?.name ?? "Client";
  const from = before[0]?.weight_kg ?? client?.start_weight;
  const mine = reviews.find((r) => r.check_in_id === c.id);
  const lastNote = before.map((b) => reviews.find((r) => r.check_in_id === b.id)?.note).find(Boolean);
  const lastPhoto = before.find((b) => b.photo_path);
  const photo = (x: CheckIn) => <figure key={x.id}><a href={`/files/${x.photo_path}`} target="_blank" rel="noreferrer"><img src={`/files/${x.photo_path}`} alt={`${name}, week of ${longDate(x.week_start)}`} /></a><figcaption>Week of {shortDate(x.week_start)}</figcaption></figure>;
  return (
    <>
      <Top small={<Link href="/trainer/check-ins">Check-ins</Link>} title={name}><Link className="pill sm" href={`/trainer/clients/${c.client_id}`}>Open client</Link></Top>
      <section className="panel card rv">
        <dl>
          <div><dt>Week of</dt><dd>{longDate(c.week_start)}</dd></div>
          <div><dt>Weight</dt><dd>{kg(c.weight_kg)}</dd></div>
          {from != null && <div><dt>{before[0] ? "Since last check-in" : "Since the start"}</dt><dd>{change(c.weight_kg, from)}</dd></div>}
          <div><dt>Workouts done</dt><dd>{logs.length}</dd></div>
          {client?.goal && <div><dt>Goal</dt><dd>{client.goal}</dd></div>}
          {c.note && <div className="wide"><dt>Client&apos;s note</dt><dd>{c.note}</dd></div>}
          {lastNote && <div className="wide"><dt>Your last private note</dt><dd>{lastNote}</dd></div>}
        </dl>
        {c.photo_path && <div className="rvpics">{lastPhoto && photo(lastPhoto)}{photo(c)}</div>}
        <ActionForm action={reviewCheckIn.bind(null, c.id)} className="rvform" label={`Review ${name}`}>
          <div className="fld"><label htmlFor="note">Private note (optional)</label><textarea className="inp" id="note" name="note" rows={2} maxLength={1000} defaultValue={mine?.note ?? ""} aria-describedby="note-help" /><small id="note-help">Only you and LMF can see this.</small></div>
          <div className="rvend" role="group" aria-label="Result">
            {Object.entries(reviewResults).map(([value, text]) => <button key={value} name="result" value={value} className="pill sm">{text}</button>)}
          </div>
          {c.reviewed_at && <p className="note2">Already reviewed{mine && `: ${reviewResults[mine.result]}`}. Choose again to change it.</p>}
        </ActionForm>
      </section>
    </>
  );
}

export default async function CheckIns({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await requireRole("trainer");
  const { id } = await searchParams;
  const db = await portalDb();
  if (id && /^[0-9a-f-]{36}$/.test(id)) {
    const [one] = await must<CheckIn[]>(db.from("check_ins").select("*").eq("id", id).limit(1));
    if (one) return <Review key={one.id} checkIn={one} />;
  }
  const [clients, waiting, recent, reviews] = await Promise.all([
    getClients(),
    must<CheckIn[]>(db.from("check_ins").select("*").is("reviewed_at", null).order("week_start").order("created_at")),
    must<CheckIn[]>(db.from("check_ins").select("*").not("reviewed_at", "is", null).order("week_start", { ascending: false }).limit(500)),
    getReviews(),
  ]);
  // The latest reviewed check-in of each client. The older ones are on the client's own page.
  const latest = clients.flatMap((c) => recent.find((r) => r.client_id === c.id) ?? []).sort((a, b) => b.week_start.localeCompare(a.week_start));
  const open = clients.filter(hasPlan);
  const table = (rows: CheckIn[], action: string) => (
    <table className="tbl plain cks">
      <thead><tr><th>Client</th><th>Week of</th><th>{action === "View" && "Result"}</th><th><span className="sr">Open</span></th></tr></thead>
      <tbody>
        {rows.map((c) => {
          const name = clients.find((x) => x.id === c.client_id)?.name ?? "Client";
          const result = reviews.find((r) => r.check_in_id === c.id)?.result;
          return (
            <tr key={c.id}>
              <td><b><Link href={`/trainer/clients/${c.client_id}`}>{name}</Link></b></td>
              <td>{shortDate(c.week_start)}</td>
              <td>{!c.reviewed_at ? "" : result ? reviewResults[result] : "Reviewed"}</td>
              <td className="r"><Link className="mini" href={`/trainer/check-ins?id=${c.id}`}>{action}<span className="sr"> {name}</span></Link></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
    <>
      <Top small="Weekly check-ins from your clients" title="Check-ins" />
      <section className="panel card">
        <h2 className="sec">To review</h2>
        {waiting.length ? table(waiting, "Review") : <p className="soft">No check-ins to review.</p>}
      </section>
      {latest.length > 0 && <section className="panel card mt"><h2 className="sec">Last reviewed</h2>{table(latest, "View")}</section>}
      {open.length > 0 && (
        <details className="panel card mt rvadd">
          <summary>Add a check-in for a client</summary>
          <ActionForm action={addCheckIn} className="stack" label="Add a check-in for a client">
            <div className="fld"><label htmlFor="client">Client</label><select className="inp" id="client" name="client">{open.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="fld"><label htmlFor="week">Week of</label><select className="inp" id="week" name="week">{recentWeeks(5).map((w) => <option key={w} value={w}>{longDate(w)}</option>)}</select></div>
            <div className="fld"><label htmlFor="weight">Weight (kg)</label><input className="inp" id="weight" name="weight" inputMode="decimal" required /></div>
            <div className="fld"><label htmlFor="note">How the week went (optional)</label><input className="inp" id="note" name="note" maxLength={500} /></div>
            <button className="pill sm">Add check-in</button>
          </ActionForm>
        </details>
      )}
    </>
  );
}
