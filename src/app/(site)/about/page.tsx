import type { Metadata } from "next";
import Link from "next/link";
import { CoachStrip } from "@/components/coach-strip";
import { HeroFacts, PageHero } from "@/components/parts";
import { getBranches, getFacts } from "@/lib/data";

export const metadata: Metadata = { title: "About", description: "LMF is a strength gym in Bengaluru built on iron and discipline." };

export default async function About() {
  const [facts, branches] = await Promise.all([getFacts(), getBranches()]);
  return (
    <>
      <PageHero
        crumb={<><Link href="/">Home</Link> / About</>}
        title={["More than", "a gym"]}
        sub="A tradition built on iron, discipline and an unrelenting pursuit of excellence."
        aside={
          <HeroFacts facts={[
            facts.years_in_bengaluru && { value: facts.years_in_bengaluru, label: "years in Bengaluru" },
            branches.length > 1 && { value: branches.length, label: "branches" },
            facts.google_rating && { value: `${facts.google_rating}★`, label: "Google rating" },
          ]} />
        }
      />
      <section className="band ink">
        <div className="wrap">
          <div className="card feature-photo" role="img" aria-label="Dumbbells on the training floor" />
          <figure className="mission steel card" style={{ marginTop: 18 }}>
            <small>Our mission</small>
            <blockquote>To build a community where discipline, strength and transformation are not goals. They are expectations.</blockquote>
          </figure>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          <div className="sec-head"><div className="qd"><div className="eyebrow">How we coach</div><h2>Direct. Calm. Earned.</h2></div></div>
          <div className="how3">
            <article className="card"><b>01</b><h3>Form first</h3><p>Load goes up only when form holds.</p></article>
            <article className="card"><b>02</b><h3>A written plan</h3><p>Every program is built for your goal, level and equipment.</p></article>
            <article className="card"><b>03</b><h3>Progress you can see</h3><p>We measure, adjust and measure again.</p></article>
          </div>
        </div>
      </section>
      <CoachStrip />
      <section className="band">
        <div className="wrap">
          <div className="ctaband card cta-gap">
            <div><h2>See the floor.</h2><p>Visit a branch. Meet a coach.</p></div>
            <Link className="pill red" href="/gym-training#book">Book a visit</Link>
          </div>
        </div>
      </section>
    </>
  );
}
