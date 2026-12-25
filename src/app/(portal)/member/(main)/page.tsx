import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { daysBetween, longDate, months, today } from "@/lib/format";
import { getMembership } from "@/lib/member";

export const metadata: Metadata = { title: "Member home" };

export default async function MemberHome() {
  const viewer = await requireMember();
  const m = await getMembership();
  const plan = m.plan(m.current?.plan_id);
  const length = m.current ? daysBetween(m.current.starts_on, m.current.ends_on) + 1 : 0;
  const day = m.current ? Math.min(length, Math.max(0, daysBetween(m.current.starts_on, today()) + 1)) : 0;
  return (
    <>
      <div className="top">
        <div className="qd"><small>{longDate(today())}</small><h1>Hello, {viewer.name.split(" ")[0]}.</h1></div>
        <div className="acts"><Link className="pill red sm" href="/member/membership">Renew membership</Link></div>
      </div>
      <div className="g g-73">
        <section className="panel card">
          <h2 className="pl">Membership status {m.current ? <span className="st on">{m.current.status}</span> : <span className="st out">Ended</span>}</h2>
          {m.current && m.endsOn ? (
            <>
              <div className="days">
                <b>{m.daysLeft}<small>days left</small></b>
                <div className="track2">
                  <div className="t"><span>{longDate(m.current.starts_on)}</span><span>{longDate(m.current.ends_on)}</span></div>
                  <div className="bar"><i style={{ width: `${(day / length) * 100}%` }} /></div>
                  <div className="t"><span>Day {day} of {length}</span></div>
                </div>
              </div>
              <div className="hr" />
              <div className="kv">
                <div><small>Plan</small><b>{plan?.name.split(",")[0] ?? "Online coaching"}</b></div>
                <div><small>Length</small><b>{plan ? months(plan.duration_months) : "–"}</b></div>
                <div><small>Valid until</small><b>{longDate(m.endsOn)}</b></div>
              </div>
            </>
          ) : (
            <p style={{ color: "#C9CDD2" }}>You have no active plan. Renew to start again.</p>
          )}
        </section>
        <section className="panel card">
          <h2 className="pl">Your trainer</h2>
          <p style={{ color: "#C9CDD2" }}>LMF assigns your trainer after checking your profile. Their name will show here.</p>
        </section>
      </div>
    </>
  );
}
