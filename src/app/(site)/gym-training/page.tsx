import type { Metadata } from "next";
import Link from "next/link";
import { CoachStrip } from "@/components/coach-strip";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { Icon, PageHero, Tape } from "@/components/parts";
import { GymPlans } from "@/components/plans";
import { getBranches, getFacts, getPlans } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";
import { branchCount, hoursText, sharedHours } from "@/lib/format";

export const metadata: Metadata = {
  title: "Gym training",
  description: "Strength training on the floor at LMF in Bengaluru, with coaches every session. Book a visit.",
};

export default async function GymTraining() {
  const [facts, branches, plans] = await Promise.all([getFacts(), getBranches(), getPlans()]);
  const shared = sharedHours(branches);
  const hours = shared && hoursText(shared.opens, shared.closes);
  const gym = plans.filter((p) => p.type === "gym");
  const lead = [branches.length > 1 && `${branchCount(branches.length)}.`, hours && `Open every day, ${hours}.`].filter(Boolean).join(" ");
  // Facilities come from the design and are not confirmed per branch yet.
  const facilities = [
    ["barbell", "Free weights and racks", "Barbells, plates, dumbbells"],
    ["rack", "Strength machines", "Plate-loaded and cable"],
    ["cardio", "Cardio zone", "Treadmills, bikes, rowers"],
    ["kettlebell", "Functional area", "Turf, kettlebells, sleds"],
    ["coach", "Coaches on the floor", "Every session, both branches"],
    ["water", "Steam room", "Branch to be confirmed"],
    ["locker", "Lockers and changing rooms", "Showers on site"],
    ["hours", "Open every day", hours ?? "Timings to be confirmed"],
  ];
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Gym training</>} title={["Train on", "the floor"]} lead={lead || "Strength training with a coach on the floor."}>
        <div className="ctas">
          <Link className="pill red" href="#book">Book a visit</Link>
          {gym.length > 0 && <Link className="pill" href="#plans">See plans</Link>}
        </div>
      </PageHero>
      <Tape words={[...branches.map((b) => b.name), "Coaches on the floor", hours ? "Open every day" : "Strength"]} />

      <section className="band" id="book">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Booking and enquiry</div>
            <h2>Three steps to your first session.</h2>
            <div className="steps">
              <div><b>01</b><h3>Visit a branch</h3><p>See the floor and meet a coach.</p></div>
              <div><b>02</b><h3>Pick a program</h3><p>Tell us your goal. We match the plan.</p></div>
              <div><b>03</b><h3>Start training</h3><p>{facts.contract_policy ? `${facts.contract_policy}.` : "Your coach sets the first week."}</p></div>
            </div>
            <TalkLine />
          </div>
          <LeadFormSection variant="visit" />
        </div>
      </section>

      {showPlaceholders() && (
        <section id="facilities">
          <div className="sband steel">
            <div className="wrap sec-head">
              <div><div className="eyebrow">Gym facilities</div><h2>Built for iron.</h2></div>
              <p style={{ color: "#DADDE0" }}>Facilities may differ by branch. Ask the desk.</p>
            </div>
          </div>
          <div className="wrap lift">
            <div className="hgrid c4" style={{ boxShadow: "var(--shadow-raised)" }}>
              {facilities.map(([icon, title, text]) => <div key={title}><Icon name={icon} /><h3>{title}</h3><p>{text}</p></div>)}
            </div>
            <div className="bento">
              <div className="ph photo" role="img" aria-label="Kettlebells on the strength floor"><span>Strength floor</span></div>
              <div className="ph" role="img" aria-label="Cardio zone photo placeholder"><span>Cardio zone · photo</span></div>
              <div className="ph" role="img" aria-label="Changing rooms photo placeholder"><span>Changing rooms · photo</span></div>
            </div>
          </div>
        </section>
      )}

      <CoachStrip />

      {gym.length > 0 && (
        <section className="band" id="plans">
          <div className="wrap">
            <div className="sec-head">
              <div><div className="eyebrow">Membership plans and pricing</div><h2>Pick a length.<br />Show up.</h2></div>
              <p>{[facts.contract_policy && `${facts.contract_policy}.`, hours && `Open every day, ${hours}.`].filter(Boolean).join(" ")}</p>
            </div>
            <GymPlans plans={gym} />
            <div className="ptrow card">
              <div><h3>Personal training</h3><p>One-on-one coaching, added to any plan. Price on enquiry.</p></div>
              {facts.phone && <a className="pill" href={`tel:${facts.phone}`}>Call the desk</a>}
            </div>
            {gym.some((p) => p.is_placeholder) && <p className="fineprint">Prices are placeholders until LMF confirms them.</p>}
          </div>
        </section>
      )}
    </>
  );
}
