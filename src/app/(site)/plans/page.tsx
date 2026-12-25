import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHero } from "@/components/parts";
import { GymPlans, OnlinePlans } from "@/components/plans";
import { getCheckout } from "@/lib/checkout";
import { getFacts, getPlans } from "@/lib/data";

export const metadata: Metadata = { title: "Plans and pricing", description: "LMF gym memberships and online coaching plans." };

export default async function Plans() {
  const [facts, plans, checkout] = await Promise.all([getFacts(), getPlans(), getCheckout()]);
  const gym = plans.filter((p) => p.type === "gym");
  const online = plans.filter((p) => p.type === "online");
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Plans</>} title={["Pick a", "plan"]} lead="Train on the floor, or be coached anywhere.">
        <div className="ctas">
          {online.length > 0 && <Link className="pill red" href="#online">Online coaching</Link>}
          {gym.length > 0 && <Link className="pill" href="#gym">Gym membership</Link>}
          {plans.length === 0 && <Link className="pill red" href="/contact">Ask for prices</Link>}
        </div>
      </PageHero>
      {online.length > 0 && (
        <section className="band ink" id="online">
          <div className="wrap">
            <div className="sec-head"><div><div className="eyebrow">Online coaching</div><h2>Pick a program and a length.</h2></div></div>
            <Suspense><OnlinePlans plans={online} checkout={!!checkout} /></Suspense>
            {online.some((p) => p.is_placeholder) && <p className="fineprint">Test prices. LMF has not confirmed online prices, and no real payment is taken.</p>}
          </div>
        </section>
      )}
      {gym.length > 0 && (
        <section className="band" id="gym">
          <div className="wrap">
            <div className="sec-head">
              <div><div className="eyebrow">Gym membership</div><h2>Pick a length.<br />Show up.</h2></div>
              {facts.contract_policy && <p>{facts.contract_policy}. Paid at the branch.</p>}
            </div>
            <GymPlans plans={gym} />
            {gym.some((p) => p.is_placeholder) && <p className="fineprint">Prices are placeholders until LMF confirms them.</p>}
          </div>
        </section>
      )}
    </>
  );
}
