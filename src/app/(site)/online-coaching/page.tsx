import type { Metadata } from "next";
import Link from "next/link";
import { CoachStrip } from "@/components/coach-strip";
import { FaqList } from "@/components/faq-list";
import { faqPage, JsonLd } from "@/lib/seo";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { HeroFacts, Icon, PageHero, Tape } from "@/components/parts";
import { ProgramCards } from "@/components/program-cards";
import { Quiz } from "@/components/quiz";
import { included } from "@/content/online";
import { onlinePrograms } from "@/content/programs";
import { getFaqs } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";

export const metadata: Metadata = {
  title: "Online coaching",
  description: "Online strength coaching from LMF: a plan for your goal and a coach who checks your progress.",
};

export default async function OnlineCoaching() {
  const faqs = await getFaqs("online");
  const preview = showPlaceholders();
  return (
    <div className="flow">
      <PageHero
        way="online"
        crumb={<><Link href="/">Home</Link> / Online coaching</>}
        title={["Coached", "anywhere"]}
        lead="A plan for your goal. A coach who checks your progress."
        sub="The same LMF coaches, the same standard, wherever you train. At home, at your gym or on the road."
        aside={preview ? (
          <div className="video card" role="img" aria-label="Placeholder for the how it works video">
            <span className="play"><Icon name="play" /></span><span className="chip">How it works · video to come</span>
          </div>
        ) : <HeroFacts facts={[{ value: onlinePrograms.length, label: "programs" }, { value: "Weekly", label: "check-ins with your coach" }]} />}
      >
        <div className="ctas">
          <Link className="pill red" href="#quiz">Find my program</Link>
          <Link className="pill" href="/programs#online">Programs &amp; prices</Link>
        </div>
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
          <div className="hgrid c3 pair2">
            {included.map((x) => <div key={x.title}><Icon name={x.icon} /><h3>{x.title}</h3><p>{x.text}</p></div>)}
          </div>
        </div>
      </section>

      <CoachStrip />

      {preview && (
        <section className="band">
          <div className="wrap">
            <div className="sec-head"><div><div className="eyebrow">Member results</div><h2>Results, in numbers.</h2></div><p>Shown only with each client’s written consent.</p></div>
            <div className="res3 swipe" tabIndex={0} role="group" aria-label="Member results">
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

      <section className="band ink">
        <div className="wrap">
          <div className="ctaband card cta-gap">
            <div><h2>Pick a program and a length.</h2><p>Compare every program and its price in one place.</p></div>
            <Link className="pill red" href="/programs#online">See prices</Link>
          </div>
        </div>
      </section>

      <section className="band" id="coach">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Free call</div>
            <h2>Talk to a coach first.</h2>
            <p style={{ marginTop: 18, color: "#C9CDD2", maxWidth: 420 }}>Tell us your goal. A coach calls you, answers your questions and suggests a program. No payment needed.</p>
            <TalkLine />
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
    </div>
  );
}
