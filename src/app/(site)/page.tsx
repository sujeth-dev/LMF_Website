import Link from "next/link";
import { BranchMapArt, HeroBadgeArt } from "@/components/artwork";
import { BeforeAfter } from "@/components/before-after";
import { BranchCards } from "@/components/branch-cards";
import { Icon, PlateEdge, Tape } from "@/components/parts";
import { getBranches, getFacts, getTrainers } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";
import { JsonLd, organization } from "@/lib/seo";
import { branchCount, hoursText, sharedHours } from "@/lib/format";

export default async function Home() {
  const [facts, branches, trainers] = await Promise.all([getFacts(), getBranches(), getTrainers()]);
  const hours = sharedHours(branches);
  const names = branches.map((b) => b.name);
  const years = facts.years_in_bengaluru;
  const stats = [
    years && { value: years, label: "years in Bengaluru" },
    branches.length > 1 && { value: branches.length, label: `branches · ${names.join(" · ")}` },
    hours && { value: `${hours.opens.slice(0, 2)}–${hours.closes.slice(0, 2)}`, label: "open daily" },
    facts.google_rating && { value: <>{facts.google_rating}<i>★</i></>, label: "Google rating" },
  ].filter((s) => !!s);
  const features = [
    years && { icon: "timer", text: `${years} years of excellence` },
    { icon: "barbell", text: facts.equipment ? `Premium ${facts.equipment}` : "Built for strength" },
    { icon: "coach", text: "Professional trainers" },
    { icon: "results", tone: "red" as const, text: "Transformation focused" },
  ].filter((f) => !!f);
  const knownMap = branches.some((b) => b.slug === "kammanahalli") && branches.some((b) => b.slug === "hrbr-layout");

  return (
    <>
      <JsonLd data={organization(facts.phone)} />
      <header className="hero" id="top">
        <Link className="round" href="/locations" aria-label="Leon Maestro de Fitness, find a branch">
          <HeroBadgeArt /><img src="/brand/logos/lmf-symbol-red.svg" alt="" />
        </Link>
        <div className="wrap">
          <h1>Forge<br />your<br />strength<i>.</i></h1>
          <div className="under">
            <p>Where iron meets discipline. A premium training experience for people who refuse average.</p>
            <div>
              <Link className="pill red" href="/contact">Enquire</Link>
              <Link className="pill" href="/locations">Visit a location →</Link>
            </div>
          </div>
          {stats.length > 0 && (
            <div className="stats" role="group" aria-label="LMF in numbers">
              {stats.map((s) => <div className="stat" key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}
            </div>
          )}
        </div>
      </header>
      <Tape words={["Forge", "Strength", "Mastery", ...names]} />

      <section className="about band" id="about">
        <div className="wrap">
          <div className="abg">
            <div className="abt qd">
              <div className="eyebrow">About LMF</div>
              <h2>More than a gym.<br />A standard.</h2>
              <p>
                LMF is not a trend. It is a tradition built on iron, discipline and an unrelenting pursuit of excellence
                {years ? `, in Bengaluru for over ${years.replace("+", "")} years.` : "."}
              </p>
            </div>
            <div className="abp card" role="img" aria-label="Kettlebells on the training floor">
              <span>Training floor{facts.equipment && ` · ${facts.equipment}`}</span>
            </div>
            <figure className="mission steel card">
              <small>Our mission</small>
              <blockquote>To build a community where discipline, strength and transformation are not goals. They are expectations.</blockquote>
            </figure>
          </div>
          <div className="fstrip card">
            {features.map((f) => (
              <div className="feat" key={f.text}><span><Icon name={f.icon} tone={"tone" in f ? f.tone : undefined} /></span><h3>{f.text}</h3></div>
            ))}
          </div>
        </div>
      </section>

      <section className="programs" id="programs">
        <div className="sband steel">
          <div className="wrap phd">
            <div><div className="eyebrow">Choose your fitness journey</div><h2>Two ways<br />to train.</h2></div>
            <div className="chips">
              {facts.offer && <span className="chip red">{facts.offer}</span>}
              {facts.contract_policy && <span className="chip">{facts.contract_policy}</span>}
            </div>
          </div>
        </div>
        <div className="wrap lift">
          <div className="pg2">
            <article className="way card">
              <div className="top"><b>01</b><Icon name="barbell" /></div>
              <small>Offline · Gym training</small>
              <h3>Train on the floor.</h3>
              <ul>
                {names.length > 0 && <li>{names.join(" and ")}</li>}
                {hours && <li>Open every day, {hoursText(hours.opens, hours.closes)}</li>}
                <li>Coaches on the floor, every session</li>
              </ul>
              <Link className="pill red sm" href="/gym-training">Join now →</Link>
            </article>
            <article className="way card">
              <div className="top"><b>02</b><Icon name="coach" /></div>
              <small>Online · Coaching</small>
              <h3>Coached anywhere.</h3>
              <ul><li>A plan built for your goal</li><li>Regular check-ins with your coach</li><li>Train at home or at any gym</li></ul>
              <Link className="pill red sm" href="/online-coaching">Start online →</Link>
            </article>
          </div>
        </div>
      </section>

      {trainers.length > 0 && (
        <section className="band" id="coaches">
          <div className="wrap">
            <div className="team steel card">
              <div className="faces" aria-hidden="true">
                {trainers.slice(0, 4).map((t) => (
                  <div className="ph" key={t.id} style={t.photo_path ? { background: `url(${t.photo_path}) center/cover` } : undefined} />
                ))}
              </div>
              <div>
                <div className="eyebrow">Your coaches</div>
                <h2>Know who trains you.</h2>
                <p>See each coach’s experience and what they specialise in.</p>
              </div>
              <Link className="pill red" href="/about#coaches">Meet the team</Link>
            </div>
          </div>
        </section>
      )}

      {/* Results and reviews need written consent, so production shows none yet. */}
      {showPlaceholders() && (
        <>
          <PlateEdge />
          <section className="reviews band" id="reviews">
            <div className="wrap">
              <div className="qd qd-head"><div className="eyebrow">Member results</div><h2>Verified<br />results.</h2></div>
              <div className="ra">
                <BeforeAfter before="Month 0 · 00 kg" after="Month 3 · 00 kg" />
                <div className="rinfo card">
                  <div className="ri"><small>Transformation</small><div className="kg">00<em>→</em>00<span>kg</span></div><p>[Result]. [Member name], [Branch].</p></div>
                  <div className="ri rq"><q>[Member quote, used with written consent.]</q><p><b>[Member name]</b> · [Branch] · Google review</p></div>
                  {facts.google_rating && (
                    <div className="ri rr"><small>Google rating</small><b>{facts.google_rating}<i>★</i></b><p>Across both branches</p></div>
                  )}
                </div>
              </div>
              <p className="consent">Photos and names are placeholders. Member photos and reviews go live only with each member’s written consent.</p>
            </div>
          </section>
        </>
      )}
      <Tape reverse words={["Built in Bengaluru", "Measured in kilos", "Forge", "Strength", "Mastery"]} />

      {branches.length > 0 && (
        <section className="branches" id="branches">
          <div className="bh sband steel">
            <div className="wrap">
              <div className="eyebrow">Find your nearest gym</div>
              <h2>{branches.length > 1 ? <>{branchCount(branches.length)}.<br />One standard.</> : "Find us."}</h2>
            </div>
          </div>
          <div className="wrap">
            {knownMap && <div className="map card"><BranchMapArt /><span className="cap">Map is stylised · pins open Google Maps</span></div>}
            <div className={knownMap ? undefined : "lift"}><BranchCards branches={branches} phone={facts.phone} /></div>
          </div>
        </section>
      )}
    </>
  );
}
