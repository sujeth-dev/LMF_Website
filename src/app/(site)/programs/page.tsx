import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHero } from "@/components/parts";
import { GymPlans, OnlinePlans } from "@/components/plans";
import { PlanNotes } from "@/components/plan-notes";
import { ProgramCards } from "@/components/program-cards";
import { onlinePrograms } from "@/content/programs";
import { getCheckout } from "@/lib/checkout";
import { getFacts, getPlans } from "@/lib/data";

export const metadata: Metadata = { title: "Programs and pricing", description: "Every LMF online program and gym membership, with prices." };

export default async function Programs() {
  const [facts, plans, checkout] = await Promise.all([getFacts(), getPlans(), getCheckout()]);
  const gym = plans.filter((p) => p.type === "gym");
  const online = plans.filter((p) => p.type === "online");
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Programs and pricing</>} title={["Programs", "& pricing"]} lead="Be coached anywhere, or train on the floor.">
        <div className="ctas">
          <Link className="pill red" href="#online">Online coaching</Link>
          <Link className="pill" href="#gym">Gym membership</Link>
        </div>
      </PageHero>

      <section className="band ink" id="online">
        <div className="wrap">
          <div className="sec-head">
            <div><div className="eyebrow">Online coaching</div><h2>{online.length ? "Pick your program." : <>Five programs.<br />One for you.</>}</h2></div>
            <p>Not sure which one? <Link href="/online-coaching#quiz">Answer four quick questions</Link></p>
          </div>
          {online.length ? <Suspense><OnlinePlans plans={online} checkout={!!checkout} /></Suspense> : <ProgramCards programs={onlinePrograms} />}
          <PlanNotes plans={online} />
        </div>
      </section>

      <section className="band" id="gym">
        <div className="wrap">
          <div className="sec-head">
            <div><div className="eyebrow">Gym membership</div><h2>Pick a length.<br />Show up.</h2></div>
            {facts.contract_policy && <p>{facts.contract_policy}. Paid at the branch.</p>}
          </div>
          {gym.length > 0 && <GymPlans plans={gym} />}
          <div className="ptrow card">
            <div><h3>Personal training</h3><p>One-on-one coaching, added to any plan. Price on enquiry.</p></div>
            {facts.phone && <a className="pill" href={`tel:${facts.phone}`}>Call the desk</a>}
          </div>
          {gym.some((p) => p.is_placeholder) && <p className="fineprint">Prices are placeholders until LMF confirms them.</p>}
          <div className="ctaband card">
            <div><h2>See the floor first.</h2><p>Visit a branch. Meet a coach.</p></div>
            <Link className="pill red" href="/gym-training#book">Book a visit</Link>
          </div>
        </div>
      </section>
    </>
  );
}
