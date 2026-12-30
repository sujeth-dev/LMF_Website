import type { Metadata } from "next";
import Link from "next/link";
import { CoachStrip } from "@/components/coach-strip";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { HeroFacts, Icon, PageHero, Tape } from "@/components/parts";
import { getBranches, getFacts } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";
import { clock, hoursText, sharedHours } from "@/lib/format";

export const metadata: Metadata = {
  title: "Gym training",
  description: "Strength training on the floor at LMF in Bengaluru, with coaches every session. Book a visit.",
};

export default async function GymTraining() {
  const [facts, branches] = await Promise.all([getFacts(), getBranches()]);
  const shared = sharedHours(branches);
  const hours = shared && hoursText(shared.opens, shared.closes);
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
    <div className="flow">
      <PageHero way="gym" crumb={<><Link href="/">Home</Link> / Gym training</>} title={["Train on", "the floor"]}
        photo={{ of: "kettlebells", label: "Kettlebells on the training floor" }}
        sub="Barbells, plates and a coach on the floor, every session."
        aside={
          <HeroFacts facts={[
            branches.length > 1 && { value: branches.length, label: "branches" },
            shared && { value: clock(shared.opens), label: `to ${clock(shared.closes)}, every day` },
          ]} />
        }
      >
        <div className="ctas">
          <Link className="pill red" href="#book">Book a visit</Link>
          <Link className="pill" href="/programs#gym">See prices</Link>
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
            <div className="hgrid c4 pair2" style={{ boxShadow: "var(--shadow-raised)" }}>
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

      <section className="band">
        <div className="wrap">
          <div className="ctaband card cta-gap">
            <div><h2>Pick a length. Show up.</h2><p>{facts.contract_policy ? `${facts.contract_policy}. ` : ""}Compare every membership in one place.</p></div>
            <Link className="pill red" href="/programs#gym">See prices</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
