import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckInDetail, Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { longDate, plural } from "@/lib/format";
import { getClients, getNumbers, hasPlan, must, portalDb, recentWeeks, type CheckIn } from "@/lib/portal";
import { addCheckIn, reviewCheckIn } from "@/lib/trainer-actions";

export const metadata: Metadata = { title: "Check-ins" };

export default async function CheckIns() {
  await requireRole("trainer");
  const db = await portalDb();
  const [clients, n, waiting, recent] = await Promise.all([
    getClients(), getNumbers(),
    must<CheckIn[]>(db.from("check_ins").select("*").is("reviewed_at", null).order("created_at").limit(50)),
    must<CheckIn[]>(db.from("check_ins").select("*").not("reviewed_at", "is", null).order("reviewed_at", { ascending: false }).limit(10)),
  ]);
  const name = (id: string) => clients.find((c) => c.id === id)?.name ?? "Client";
  const open = clients.filter(hasPlan);
  return (
    <>
      <Top small={n.to_review ? `${plural(n.to_review, "check-in")} waiting, oldest first` : "Nothing waiting"} title="Check-ins." />
      <div className="g g-73">
        <div className="g start">
          {waiting.map((c) => (
            <section className="panel card" key={c.id}>
              <h2 className="cn"><Link href={`/trainer/clients/${c.client_id}`}>{name(c.client_id)}</Link></h2>
              <CheckInDetail checkIn={c} />
              <ActionForm action={reviewCheckIn.bind(null, c.id)} className="stack" label={`Review ${name(c.client_id)}`}>
                <div className="fld"><label htmlFor={`n-${c.id}`}>Note the client will see (optional)</label><textarea className="inp" id={`n-${c.id}`} name="trainer_note" maxLength={1000} /></div>
                <div className="btnrow"><button className="pill red sm">Mark reviewed</button></div>
              </ActionForm>
            </section>
          ))}
          {!waiting.length && <section className="panel card"><p className="soft">You have reviewed every check-in.</p></section>}
        </div>
        <div className="g start">
          <section className="panel card">
            <h2 className="pl">Add a check-in for a client</h2>
            {open.length ? (
              <ActionForm action={addCheckIn} className="stack" label="Add a check-in for a client">
                <p className="note2" style={{ margin: 0 }}>Use this when a client sent you their weight another way.</p>
                <div className="fld"><label htmlFor="client">Client</label><select className="inp" id="client" name="client">{open.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div className="fld"><label htmlFor="week">Week of</label><select className="inp" id="week" name="week">{recentWeeks(5).map((w) => <option key={w} value={w}>{longDate(w)}</option>)}</select></div>
                <div className="fld"><label htmlFor="weight">Weight (kg)</label><input className="inp" id="weight" name="weight" inputMode="decimal" required /></div>
                <div className="fld"><label htmlFor="note">How the week went (optional)</label><input className="inp" id="note" name="note" maxLength={500} /></div>
                <button className="pill sm">Add check-in</button>
              </ActionForm>
            ) : <p className="soft">You have no clients with a running plan.</p>}
          </section>
          <section className="panel card">
            <h2 className="pl">Reviewed lately</h2>
            {recent.length ? recent.map((c) => <div key={c.id}><h3 className="cn">{name(c.client_id)}</h3><CheckInDetail checkIn={c} /></div>) : <p className="soft">Nothing yet.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
