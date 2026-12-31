import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { Top } from "@/components/portal-parts";
import { ReviewQueue } from "@/components/review-queue";
import { requireRole } from "@/lib/auth";
import { kg, longDate, plural, shortDate } from "@/lib/format";
import { getClients, getNumbers, hasPlan, must, portalDb, recentWeeks, type CheckIn } from "@/lib/portal";
import { addCheckIn, reviewCheckIn } from "@/lib/trainer-actions";

export const metadata: Metadata = { title: "Check-ins" };

export default async function CheckIns({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireRole("trainer");
  const { client: first } = await searchParams;
  const db = await portalDb();
  const [clients, n, waiting, recent] = await Promise.all([
    getClients(), getNumbers(),
    must<CheckIn[]>(db.from("check_ins").select("*").is("reviewed_at", null).order("week_start").order("created_at").limit(30)),
    must<CheckIn[]>(db.from("check_ins").select("*").not("reviewed_at", "is", null).order("reviewed_at", { ascending: false }).limit(10)),
  ]);
  const who = (id: string) => clients.find((c) => c.id === id);
  // What the trainer needs beside each one: the check-ins before it, and the workouts of that week.
  const list = await Promise.all(waiting.map(async (c) => {
    const [before, logs] = await Promise.all([
      must<CheckIn[]>(db.from("check_ins").select("*").eq("client_id", c.client_id).lt("week_start", c.week_start).order("week_start", { ascending: false }).limit(12)),
      must<{ day: number }[]>(db.from("workout_logs").select("day").eq("client_id", c.client_id).eq("week_start", c.week_start)),
    ]);
    const photo = before.find((b) => b.photo_path);
    return {
      id: c.id, clientId: c.client_id, name: who(c.client_id)?.name ?? "Client", goal: who(c.client_id)?.goal ?? null, week: c.week_start, weight: c.weight_kg, note: c.note,
      byTrainer: c.entered_by === "trainer", last: before[0]?.weight_kg ?? null, start: who(c.client_id)?.start_weight ?? null, photo: c.photo_path,
      lastPhoto: photo ? { path: photo.photo_path!, week: photo.week_start } : null, lastReply: before.find((b) => b.trainer_note)?.trainer_note ?? null, workouts: logs.length,
    };
  }));
  const open = clients.filter(hasPlan);
  return (
    <>
      <Top small={n.to_review ? `${plural(n.to_review, "check-in")} to answer, oldest first` : "Nothing to answer"} title="Check-ins." />
      <ReviewQueue list={list} first={first} review={reviewCheckIn} />
      <section className="panel card mt rvdone">
        <h2 className="rvh">Answered</h2>
        {recent.length ? (
          <ul>
            {recent.map((c) => (
              <li key={`${c.id}${c.reviewed_at}`}>
                <details>
                  <summary><b>{who(c.client_id)?.name ?? "Client"}</b><span>{kg(c.weight_kg)}, week of {shortDate(c.week_start)}</span><em>{c.trainer_note ? "Change reply" : "Add a reply"}</em></summary>
                  {c.note && <p className="stnote"><small>They wrote</small>{c.note}</p>}
                  <ActionForm action={reviewCheckIn.bind(null, c.id)} className="stack" label={`Change the reply to ${who(c.client_id)?.name ?? "Client"}, week of ${shortDate(c.week_start)}`}>
                    <div className="fld"><label htmlFor={`r-${c.id}`}>Your reply</label><textarea className="inp" id={`r-${c.id}`} name="trainer_note" rows={2} maxLength={1000} defaultValue={c.trainer_note ?? ""} /></div>
                    <button className="pill sm">Save reply</button>
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        ) : <p className="soft">Check-ins you have answered show here.</p>}
      </section>
      {open.length > 0 && (
        <details className="panel card mt rvadd">
          <summary>A client sent their weight another way? Add it here</summary>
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
