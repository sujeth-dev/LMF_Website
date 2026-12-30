import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckInStory } from "@/components/check-in-story";
import { PhotoInput } from "@/components/photo-input";
import { Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { addDays, kg, longDate, plural, today, weekOf, weightChange } from "@/lib/format";
import { bestLifts } from "@/lib/lifts";
import { sendCheckIn } from "@/lib/member-actions";
import { getCheckIns, getClient, getWorkoutLogs, hasPlan } from "@/lib/portal";

export const metadata: Metadata = { title: "Progress" };

export default async function Progress() {
  const viewer = await requireMember();
  const [checkIns, client, logs] = await Promise.all([getCheckIns(viewer.id), getClient(viewer.id), getWorkoutLogs(viewer.id)]);
  const me = client!;
  const week = weekOf(today());
  const sent = checkIns.find((c) => c.week_start === week);
  const [top] = bestLifts(logs);
  return (
    <>
      <Top small="One check-in a week" title="Progress."><Link className="pill sm" href="/member/share">Make a share card</Link></Top>
      <section className="panel card">
        {sent ? (
          <><p style={{ fontWeight: 700 }}>Your check-in is in.</p><p className="note2">{sent.reviewed_at ? "Your trainer has reviewed it." : "Your trainer will review it."} The next one opens on {longDate(addDays(week, 7))}.</p></>
        ) : hasPlan(me) ? (
          <ActionForm action={sendCheckIn} className="ckform" label="Weekly check-in">
            <h2>This week&apos;s check-in.</h2>
            <div className="fld"><label htmlFor="weight">Weight (kg)</label><input className="inp" id="weight" name="weight" inputMode="decimal" placeholder="72.5" required /></div>
            <div className="fld"><label htmlFor="note">How did the week go?</label><input className="inp" id="note" name="note" maxLength={500} placeholder="One line is enough." /></div>
            <div className="fld"><label htmlFor="photo">Photo (optional)</label><PhotoInput id="photo" /></div>
            <button className="pill red">Send check-in</button>
          </ActionForm>
        ) : <p className="soft">Check-ins open while your plan is running.</p>}
      </section>
      <section className="panel card mt">
        <div className="prs">
          <div>
            <h2>{me.weight_lost === null ? "Your progress." : `${weightChange(me.weight_lost)}.`}</h2>
            <p>{me.start_weight !== null && me.latest_weight !== null ? `From ${kg(me.start_weight)} to ${kg(me.latest_weight)}.` : "Your first check-in will show here."}</p>
            {logs.length > 0 && <p>{plural(logs.length, "workout")} done.{top && top.best > top.first && ` ${top.name} is up ${kg(top.best - top.first)}.`}</p>}
          </div>
        </div>
        {checkIns.length > 0 && <CheckInStory key={checkIns[0].id} start={me.start_weight} checkIns={checkIns} />}
      </section>
    </>
  );
}
