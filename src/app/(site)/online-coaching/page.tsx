import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FaqList } from "@/components/faq-list";
import { faqPage, JsonLd } from "@/lib/seo";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { Icon, PageHero, Tape } from "@/components/parts";
import { OnlinePlans } from "@/components/plans";
import { ProgramCards } from "@/components/program-cards";
import { Quiz } from "@/components/quiz";
import { included } from "@/content/online";
import { onlinePrograms } from "@/content/programs";
import { PlanNotes } from "@/components/plan-notes";
import { getCheckout } from "@/lib/checkout";
import { getFaqs, getPlans, getTrainers } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";

export const metadata: Metadata = {
  title: "Online coaching",
  description: "Online strength coaching from LMF: a plan for your goal and a coach who checks your progress.",
};

export default async function OnlineCoaching() {
  const [plans, faqs, trainers, checkout] = await Promise.all([getPlans(), getFaqs("online"), getTrainers(), getCheckout()]);
  const online = plans.filter((p) => p.type === "online");
  const preview = showPlaceholders();
  return (
    <>
      <PageHero
        crumb={<><Link href="/">Home</Link> / Online coaching</>}
        title={["Coached", "anywhere"]}
        lead="A plan for your goal. A coach who checks your progress."
        sub="The same LMF coaches, the same standard, wherever you train. At home, at your gym or on the road."
      >
        <div className="ctas">
          <Link className="pill red" href="#quiz">Find my program</Link>
          <Link className="pill" href={online.length ? "#plans" : "#coach"}>{online.length ? "See plans" : "Talk to a coach"}</Link>
        </div>
        {preview && (
          <div className="video card" role="img" aria-label="Placeholder for the how it works video">
            <span className="play"><Icon name="play" /></span><span className="chip">How it works · video to come</span>
          </div>
        )}
      </PageHero>
      <Tape words={onlinePrograms.map((p) => p.name)} />

      <section className="band" id="quiz">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Four quick questions</div>
            <h2>Tell us where you are.</h2>
            <p style={{ marginTop: 18, color: "#C9CDD2", maxWidth: 420 }}>Takes under a minute. We suggest the program that fits, then you can talk it through with a coach.</p>
          </div>
          <Quiz />
        </div>
      </section>

      <section className="band ink" id="programs">
        <div className="wrap">
          <div className="sec-head"><div><div className="eyebrow">What’s your goal?</div><h2>Five programs.<br />One for you.</h2></div></div>
          <ProgramCards programs={onlinePrograms} />
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="sec-head"><div><div className="eyebrow">What you get</div><h2>Everything in every plan.</h2></div></div>
          <div className="hgrid c3">
            {included.map((x) => <div key={x.title}><Icon name={x.icon} /><h3>{x.title}</h3><p>{x.text}</p></div>)}
          </div>
        </div>
      </section>

      {preview && (
        <section className="band">
          <div className="wrap">
            <div className="sec-head"><div><div className="eyebrow">Member results</div><h2>Results, in numbers.</h2></div><p>Shown only with each client’s written consent.</p></div>
            <div className="res3">
              {["Lean Fit", "Bear Build", "Longevity Fit"].map((p) => (
                <article className="card" key={p}>
                  <div className="pair"><div>Before</div><div>After</div></div>
                  <div className="in"><b>[Result]</b><q>Client quote, used with written consent.</q><span>Client name · {p}</span></div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {online.length > 0 && (
        <section className="band ink" id="plans">
          <div className="wrap">
            <div className="sec-head"><div><div className="eyebrow">Plans</div><h2>Pick a program and a length.</h2></div></div>
            <Suspense><OnlinePlans plans={online} checkout={!!checkout} /></Suspense>
            <PlanNotes plans={online} />
          </div>
        </section>
      )}

      <section className="band" id="coach">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Free call</div>
            <h2>Talk to a coach first.</h2>
            <p style={{ marginTop: 18, color: "#C9CDD2", maxWidth: 420 }}>Tell us your goal. A coach calls you, answers your questions and suggests a program. No payment needed.</p>
            <TalkLine />
            {trainers.length > 0 && <p className="talk"><Link href="/about#coaches">Meet the team</Link></p>}
          </div>
          <LeadFormSection variant="coach" />
        </div>
      </section>

      {faqs.length > 0 && (
        <section className="band ink" id="faqs">
          <div className="wrap split">
            <div><div className="eyebrow">FAQs</div><h2>Questions, answered.</h2><p className="talk">Still unsure? <Link href="#coach">Ask a coach</Link></p></div>
            <JsonLd data={faqPage(faqs)} /><FaqList faqs={faqs} />
          </div>
        </section>
      )}
    </>
  );
}
