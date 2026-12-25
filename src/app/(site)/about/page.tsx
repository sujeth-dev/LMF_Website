import type { Metadata } from "next";
import Link from "next/link";
import { CoachCarousel } from "@/components/coach-carousel";
import { PageHero } from "@/components/parts";
import { getBranches, getFacts, getTrainers } from "@/lib/data";

export const metadata: Metadata = { title: "About", description: "LMF is a strength gym in Bengaluru built on iron and discipline." };

export default async function About() {
  const [facts, branches, trainers] = await Promise.all([getFacts(), getBranches(), getTrainers()]);
  const years = facts.years_in_bengaluru?.replace("+", "");
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / About</>} title={["More than", "a gym"]} lead="A standard." sub={`LMF is not a trend. It is a tradition built on iron, discipline and an unrelenting pursuit of excellence${years ? `, in Bengaluru for over ${years} years` : ""}.`} />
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
      {trainers.length > 0 && (
        <CoachCarousel trainers={trainers} branches={branches.map(({ id, name }) => ({ id, name }))}>
          <div className="eyebrow">Meet your coaches</div><h2>Train with the<br />best trainers.</h2>
        </CoachCarousel>
      )}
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
