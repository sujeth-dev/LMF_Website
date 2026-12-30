import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PhotoInput } from "@/components/photo-input";
import { CheckInStory } from "@/components/check-in-story";
import { Plates } from "@/components/plates";
import { Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { addDays, kg, longDate, plural, share, shortDate, today, weekOf, weightChange } from "@/lib/format";
import { sendCheckIn } from "@/lib/member-actions";
import { bestLifts } from "@/lib/lifts";
import { getCheckIns, getClient, getWorkoutLogs, hasPlan, recentWeeks } from "@/lib/portal";

export const metadata: Metadata = { title: "Progress" };

export default async function Progress() {
  const viewer = await requireMember();
  const [checkIns, client, logs] = await Promise.all([getCheckIns(viewer.id), getClient(viewer.id), getWorkoutLogs(viewer.id)]);
  const me = client!;
  const week = weekOf(today());
  const bests = bestLifts(logs);
  const heaviest = Math.max(1, ...bests.map((b) => b.best));
  const weeks = recentWeeks(8).reverse().map((from) => ({ from, n: logs.filter((l) => l.week_start === from).length }));
  const sent = checkIns.find((c) => c.week_start === week);
  return (
    <>
      <Top small="One check-in a week" title="Progress."><Link className="pill sm" href="/member/share">Make a share card</Link></Top>
      <div className="g g-37 start prog">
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
          <h2 className="pl">Your check-ins {checkIns.length > 1 && <span className="plm">Choose a point to see that week</span>}</h2>
          <div className="kv">
            <div><small>Start</small><b>{me.start_weight === null ? "–" : kg(me.start_weight)}</b></div>
            <div><small>Now</small><b>{me.latest_weight === null ? "–" : kg(me.latest_weight)}</b></div>
            <div><small>Change</small><b>{weightChange(me.weight_lost)}</b></div>
          </div>
          {checkIns.length ? <CheckInStory key={checkIns[0].id} start={me.start_weight} checkIns={checkIns} /> : <><div className="hr" /><p className="soft">Your first check-in will show here.</p></>}
          {me.weeks_due > 0 && <p className="note2">{me.weeks_done} of your last {plural(me.weeks_due, "check-in")} sent.</p>}
        </section>
      </div>
      <div className="g g2 mt">
        <section className="panel card">
          <h2 className="pl">Weights you lift</h2>
          {bests.length ? (
            <ul className="gains">{bests.slice(0, 6).map((b) => (
              <li key={b.name}><b>{b.name}</b><span>{b.best > b.first ? `${kg(b.first)} to ${kg(b.best)}` : kg(b.best)}</span><i aria-hidden="true"><i style={{ width: `${share(b.first, heaviest)}%` }} /><i className="up" style={{ width: `${share(b.best - b.first, heaviest)}%` }} /></i></li>
            ))}</ul>
          ) : <p className="soft">Enter the weights you use when you finish a workout. Your first and best will show here.</p>}
          {bests.length > 0 && <p className="note2">Grey is where you started, white is what you added.</p>}
        </section>
        <section className="panel card">
          <h2 className="pl">Workouts each week</h2>
          <div className="wkhist" role="img" aria-label={`Workouts done: ${weeks.map((w) => `week of ${shortDate(w.from)} ${w.n}`).join(", ")}`}>
            {weeks.map((w) => <div key={w.from} className={w.from === week ? "now" : ""}><b>{w.n}</b>{w.n > 0 ? <Plates total={w.n} filled={w.n} /> : <span className="plates" />}<span>{shortDate(w.from)}</span></div>)}
          </div>
          <p className="note2">{plural(logs.length, "workout")} finished in all.</p>
        </section>
      </div>
    </>
  );
}
