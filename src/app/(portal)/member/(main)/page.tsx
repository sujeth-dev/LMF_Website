import type { Metadata } from "next";
import Link from "next/link";
import { ClientWeek } from "@/components/client-week";
import { ClientStatus, Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { daysBetween, kg, longDate, plural, rupees, share, today, weekOf, weightChange, whatsappUrl } from "@/lib/format";
import { getMemberHome, getMembership } from "@/lib/member";
import { bestLifts } from "@/lib/lifts";
import { getCheckIns, getWorkoutLogs, getWorkoutPlans, hasPlan, isEnding } from "@/lib/portal";
import { readWeek } from "@/lib/week-plan";

export const metadata: Metadata = { title: "Member dashboard" };

export default async function MemberHome() {
  const viewer = await requireMember();
  const [{ me, whatsapp, link }, m, plans, checkIns, logs] = await Promise.all([getMemberHome(viewer.id), getMembership(), getWorkoutPlans(viewer.id), getCheckIns(viewer.id), getWorkoutLogs(viewer.id)]);
  const top = bestLifts(logs).slice(0, 4);
  const now = today();
  const length = m.current ? daysBetween(m.current.starts_on, m.current.ends_on) + 1 : 0;
  const day = m.current ? Math.min(length, Math.max(0, daysBetween(m.current.starts_on, now) + 1)) : 0;
  const running = me.status === "active";
  const sent = checkIns.some((c) => c.week_start === weekOf(now));
  const checkInDay = new Date(now).getUTCDay() === 0;
  const week = plans.workout && readWeek(plans.workout.content).days.some(Boolean);
  const note = checkIns.find((c) => c.trainer_note);
  const chat = whatsappUrl(whatsapp, "Hi, I have a question about my plan.");
  return (
    <>
      <Top small={longDate(now)} title={`Hello, ${viewer.name.split(" ")[0]}.`}>
        {(isEnding(me) || !hasPlan(me)) && <Link className="pill red sm" href="/member/membership">Renew plan</Link>}
      </Top>
      {link?.plan && (
        <div className="alert card"><div className="items"><div><b>{rupees(link.plan.price_inr!)}</b>to pay for {link.plan.name}</div></div><Link className="pill red sm" href={`/checkout/${link.plan.slug}?link=${link.id}`}>Pay now</Link></div>
      )}
      {running && !sent && (
        <div className="alert card"><div className="items"><div>{checkInDay ? "Today is check-in day. Your trainer is waiting for your weight and a line about the week." : "Your weekly check-in is open. Send it by Sunday."}</div></div><Link className="pill red sm" href="/member/progress">Check in</Link></div>
      )}
      <section className="wkhome">
        {week ? <ClientWeek client={me} plan={plans.workout!} whatsapp={whatsapp} /> : (
          <div className="panel card"><h2 className="pl">This week</h2><p className="soft">{plans.workout ? <>Your trainer added your workout plan as a file or a note. <Link href="/member/plan">Open my plan</Link></> : "Your workout plan will show here once your trainer adds it."}</p></div>
        )}
      </section>
      <div className="g g-73">
        <section className="panel card">
          <h2 className="pl">Your plan <ClientStatus client={me} /></h2>
          {m.current && hasPlan(me) ? (
            <>
              <div className="days">
                <b>{me.days_left}<small>{me.days_left === 1 ? "day" : "days"} left</small></b>
                <div className="track2">
                  <div className="t"><span>{longDate(m.current.starts_on)}</span><span>{longDate(m.current.ends_on)}</span></div>
                  <div className="bar"><i style={{ width: `${share(day, length)}%` }} /></div>
                  <div className="t"><span>Day {day} of {length}</span></div>
                </div>
              </div>
              <div className="hr" />
              <div className="kv">
                <div><small>Plan</small><b>{me.plan_name}</b></div>
                <div><small>Valid until</small><b>{longDate(me.ends_on!)}</b></div>
                {me.paused_until && <div><small>Paused until</small><b>{longDate(me.paused_until)}</b></div>}
              </div>
            </>
          ) : <p className="soft">You have no active plan. Renew to start again.</p>}
        </section>
        <section className="panel card">
          <h2 className="pl">Your trainer</h2>
          {me.trainer_name ? (
            <>
              <p style={{ fontSize: 20, fontWeight: 700 }}>{me.trainer_name}</p>
              {note && <><p className="quote2" style={{ marginTop: 12 }}>{note.trainer_note}</p><p className="note2">On your check-in of {longDate(note.week_start)}</p></>}
              {chat && <a className="pill sm" style={{ marginTop: 16 }} href={chat} target="_blank" rel="noreferrer">Chat on WhatsApp</a>}
            </>
          ) : <p className="soft">LMF assigns your trainer after checking your profile. Their name will show here.</p>}
        </section>
      </div>
      <section className="panel card mt">
        <div className="pl"><h2>Progress</h2><Link href="/member/progress">Details →</Link></div>
        <div className="kv k4">
          <div><small>Start</small><b>{me.start_weight === null ? "–" : kg(me.start_weight)}</b></div>
          <div><small>Now</small><b>{me.latest_weight === null ? "No check-in yet" : kg(me.latest_weight)}</b></div>
          <div><small>Change</small><b>{weightChange(me.weight_lost)}</b></div>
          <div><small>Goal</small><b>{me.goal ?? "–"}</b></div>
        </div>
        {top.length > 0 && <div className="kv k4 mt">{top.map((b) => <div key={b.name}><small>{b.name}</small><b>{kg(b.best)}</b>{b.best > b.first && <small>up from {kg(b.first)}</small>}</div>)}</div>}
        {me.weeks_due > 0 && <p className="note2">{me.weeks_done} of your last {plural(me.weeks_due, "check-in")} sent.</p>}
      </section>
    </>
  );
}
