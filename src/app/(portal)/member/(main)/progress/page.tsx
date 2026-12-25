import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { PhotoInput } from "@/components/photo-input";
import { CheckInDetail, Top, WeightChart } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { addDays, kg, longDate, plural, today, weekOf, weightChange } from "@/lib/format";
import { sendCheckIn } from "@/lib/member-actions";
import { getCheckIns, getClient, hasPlan } from "@/lib/portal";

export const metadata: Metadata = { title: "Progress" };

export default async function Progress() {
  const viewer = await requireMember();
  const [checkIns, client] = await Promise.all([getCheckIns(viewer.id), getClient(viewer.id)]);
  const me = client!;
  const week = weekOf(today());
  const sent = checkIns.find((c) => c.week_start === week);
  return (
    <>
      <Top small="One check-in a week" title="Progress." />
      <div className="g g-37">
        <section className="panel card">
          <h2 className="pl">This week <span className="plm">Week of {longDate(week)}</span></h2>
          {sent ? (
            <><p style={{ fontWeight: 700 }}>Your check-in is in.</p><p className="note2">{sent.reviewed_at ? "Your trainer has reviewed it." : "Your trainer will review it."} The next one opens on {longDate(addDays(week, 7))}.</p></>
          ) : hasPlan(me) ? (
            <ActionForm action={sendCheckIn} className="stack" label="Weekly check-in">
              <div className="fld"><label htmlFor="weight">Weight (kg)</label><input className="inp" id="weight" name="weight" inputMode="decimal" placeholder="72.5" required /></div>
              <div className="fld"><label htmlFor="note">How did the week go?</label><textarea className="inp" id="note" name="note" maxLength={500} placeholder="One line is enough." /></div>
              <div className="fld"><label htmlFor="photo">Photo (optional)</label><PhotoInput id="photo" /></div>
              <button className="pill red block">Send check-in</button>
            </ActionForm>
          ) : <p className="soft">Check-ins open while your plan is running.</p>}
        </section>
        <section className="panel card">
          <h2 className="pl">Weight</h2>
          <div className="kv">
            <div><small>Start</small><b>{me.start_weight === null ? "–" : kg(me.start_weight)}</b></div>
            <div><small>Now</small><b>{me.latest_weight === null ? "–" : kg(me.latest_weight)}</b></div>
            <div><small>Change</small><b>{weightChange(me.weight_lost)}</b></div>
          </div>
          <div className="hr" />
          <WeightChart start={me.start_weight} checkIns={checkIns} />
          {me.weeks_due > 0 && <p className="note2">{me.weeks_done} of your last {plural(me.weeks_due, "check-in")} sent.</p>}
        </section>
      </div>
      <section className="panel card mt">
        <h2 className="pl">Past check-ins</h2>
        {checkIns.length ? checkIns.map((c) => <CheckInDetail key={c.id} checkIn={c} />) : <p className="soft">Nothing yet. Your first check-in will show here.</p>}
      </section>
    </>
  );
}
