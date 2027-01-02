import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientWeek } from "@/components/client-week";
import { Avatar, CheckInDetail, ClientStatus, PlanFile, WeightChart } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { kg, longDate, plural, weightChange, whatsappUrl } from "@/lib/format";
import { choices } from "@/lib/profile";
import { getCheckIns, getClient, getReviews, getWorkoutPlans, portalDb } from "@/lib/portal";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("trainer");
  const c = await getClient((await params).id);
  if (!c) notFound();
  const [{ data: p }, checkIns, plans, reviews] = await Promise.all([
    (await portalDb()).from("client_profiles").select("*").eq("user_id", c.id).limit(1).maybeSingle(), getCheckIns(c.id), getWorkoutPlans(c.id), getReviews(c.id),
  ]);
  const chat = whatsappUrl(c.phone ?? undefined, `Hi ${c.name.split(" ")[0]}, this is your LMF trainer.`);
  const waiting = checkIns.findLast((x) => !x.reviewed_at);
  const word = (key: keyof typeof choices, v: string) => (choices[key] as Record<string, string>)[v] ?? v;
  return (
    <>
      <div className="top">
        <div><small><Link href="/trainer/clients">My clients</Link> / {c.name}</small>
          <div className="prof"><Avatar name={c.name} large /><div><h1>{c.name}</h1><div className="sub2">{c.plan_name} <ClientStatus client={c} /></div></div></div>
        </div>
        <div className="acts">{c.phone && <a className="pill sm" href={`tel:${c.phone}`}>Call</a>}{chat && <a className="pill sm" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>}</div>
      </div>
      <div className="g g-37">
        <div className="g start">
          <section className="panel card">
            <h2 className="pl">Profile</h2>
            {p ? (
              <>
                <div className="kv">
                  <div><small>Age</small><b>{p.age}</b></div><div><small>Gender</small><b>{word("gender", p.gender)}</b></div><div><small>Height</small><b>{p.height_cm} cm</b></div>
                  <div><small>Goal</small><b>{p.goal}</b></div><div><small>Experience</small><b>{word("experience", p.experience)}</b></div><div><small>Trains</small><b>{word("training_place", p.training_place)}, {word("preferred_time", p.preferred_time).toLowerCase()}</b></div>
                </div>
                <div className="hr" />
                <small className="lab">Injuries or health conditions</small><p className="lines">{p.injuries}</p>
                <small className="lab" style={{ marginTop: 14 }}>Equipment</small><p className="lines">{p.equipment}</p>
              </>
            ) : <p className="soft">The client has not filled in their profile yet.</p>}
          </section>
          <section className="panel card">
            <h2 className="pl">Plan and contact</h2>
            <div className="kv">
              <div><small>Days left</small><b>{c.days_left}</b></div><div><small>Valid until</small><b>{c.ends_on ? longDate(c.ends_on) : "–"}</b></div><div><small>Phone</small><b>{c.phone ?? "–"}</b></div>
              {c.paused_until && <div><small>Paused until</small><b>{longDate(c.paused_until)}</b></div>}
            </div>
          </section>
        </div>
        <div className="g start">
          <section className="panel card">
            <h2 className="pl">Progress {c.weeks_due > 0 && <span className="plm">{c.weeks_done} of {plural(c.weeks_due, "check-in")}</span>}</h2>
            <div className="kv"><div><small>Start</small><b>{c.start_weight === null ? "–" : kg(c.start_weight)}</b></div><div><small>Now</small><b>{c.latest_weight === null ? "–" : kg(c.latest_weight)}</b></div><div><small>Change</small><b>{weightChange(c.weight_lost)}</b></div></div>
            <div className="hr" /><WeightChart start={c.start_weight} checkIns={checkIns} />
          </section>
          <section className="panel card">
            <div className="pl"><h2>Workout and diet plan</h2><Link href={`/trainer/plans?client=${c.id}`}>Edit plans →</Link></div>
            {plans.workout && <ClientWeek client={c} plan={plans.workout} trainer />}
            <div className="btnrow" style={{ justifyContent: "flex-start" }}>{plans.workout && <PlanFile plan={plans.workout} />}{plans.diet && <PlanFile plan={plans.diet} />}</div>
            <p className="note2">Workout plan: {plans.workout ? `updated ${longDate(plans.workout.updated_at)}` : "not added yet"}. Diet plan: {plans.diet ? `updated ${longDate(plans.diet.updated_at)}` : "not added yet"}.</p>
          </section>
          <section className="panel card">
            <div className="pl"><h2>Check-ins</h2>{waiting && <Link href={`/trainer/check-ins?id=${waiting.id}`}>Review</Link>}</div>
            {checkIns.length ? checkIns.slice(0, 12).map((x) => <CheckInDetail key={x.id} checkIn={x} review={reviews.find((r) => r.check_in_id === x.id)} />) : <p className="soft">No check-ins yet.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
