import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramDial } from "@/components/artwork";
import { PageHero } from "@/components/parts";
import { PlanNotes } from "@/components/plan-notes";
import { ProgramPlans } from "@/components/plans";
import { WayTag } from "@/components/way";
import { onlinePrograms, programBySlug } from "@/content/programs";
import { strengthTraining } from "@/content/strength-training";
import { getCheckout } from "@/lib/checkout";
import { getBranches, getPlans } from "@/lib/data";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () =>
  [strengthTraining.slug, ...onlinePrograms.map((p) => p.slug)].map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = slug === strengthTraining.slug ? strengthTraining : programBySlug(slug);
  return { title: p?.name, description: p && `${p.summary} ${p.detail}`.slice(0, 160).replace(/\s\S*$/, "") };
}

export default async function ProgramPage({ params }: Props) {
  const { slug } = await params;
  const gym = slug === strengthTraining.slug;
  const program = gym ? strengthTraining : programBySlug(slug);
  if (!program) notFound();
  const [branches, plans, checkout] = await Promise.all([getBranches(), getPlans(), getCheckout()]);
  const lengths = plans.filter((p) => p.program_slug === slug);
  const canBuy = !gym && !!checkout && lengths.some((p) => p.price_inr);
  const talk = `/online-coaching?program=${slug}#coach`;
  const facts = gym
    ? [["Format", "Gym or online"], ["Level", "Beginner to advanced"], ["Sessions", "3 to 4 a week"], ...(branches.length ? [["Branches", branches.map((b) => b.name).join(", ")]] : [])]
    : [["Format", "Online coaching"], ["Goal", program.goal], ["Where", "Home or any gym"], ...(lengths.length ? [["Length", `${lengths.map((p) => p.duration_months).join(", ")} months`]] : [])];
  const others = [strengthTraining, ...onlinePrograms].filter((p) => p.slug !== slug).slice(0, 3);

  return (
    <div className="flow">
      <PageHero
        way={gym ? "gym" : "online"}
        crumb={<><Link href="/programs">Programs</Link> / {program.name}</>}
        title={[program.name]}
        lead={program.summary}
        sub={program.detail}
        aside={<ProgramDial />}
      >
        <div className="ctas">
          {canBuy && <Link className="pill red" href="#plans">Buy this program</Link>}
          <Link className={canBuy ? "pill" : "pill red"} href={gym ? "/gym-training#book" : talk}>{gym ? "Book a visit" : "Talk to a coach"}</Link>
          {gym && <Link className="pill" href="/programs#gym">See gym prices</Link>}
          {!canBuy && <Link className="pill" href={gym ? "/online-coaching" : lengths.length ? "#plans" : "/programs#online"}>{gym ? "Train it online" : "See plans"}</Link>}
        </div>
      </PageHero>
      <div className="wrap"><div className="facts">{facts.map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div></div>

      <section className="band">
        <div className={`wrap${gym ? " split" : ""}`}>
          <div className="qd">
            <div className="eyebrow">Who it is for</div>
            <h2>{gym ? "Anyone who wants to lift more." : "Is this you?"}</h2>
            <ul className="for">{program.forWho.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          {gym && (
            <div>
              <div className="wk-head"><span className="eyebrow" style={{ margin: 0 }}>A sample week</span><span>Your coach sets your own</span></div>
              <div className="week">
                {strengthTraining.week.map(([day, what, note]) => (
                  <div key={day} className={what === "Rest" ? "off" : undefined}><small>{day}</small><b>{what}</b><span>{note}</span></div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="sband steel"><div className="wrap"><div className="eyebrow">How it works</div><h2>{gym ? "Test. Train. Retest." : "Assess. Build. Adjust."}</h2></div></div>
        <div className="wrap lift">
          <div className="how3">
            {(gym ? strengthTraining.steps : onlineSteps).map(([title, text], i) => (
              <article className="card" key={title}><b>0{i + 1}</b><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </div>
      </section>

      {!gym && lengths.length > 0 && (
        <section className="band ink" id="plans">
          <div className="wrap">
            <div className="sec-head"><div><div className="eyebrow">Plans</div><h2>Pick a length.</h2></div></div>
            <div className="plans c3 swipe"><ProgramPlans plans={lengths} name={program.name} checkout={!!checkout} /></div>
            <PlanNotes plans={lengths} />
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap">
          <div className="eyebrow">More programs</div>
          <div className="more3">{others.map((p) => <Link className="card" key={p.slug} href={`/programs/${p.slug}`}><span><WayTag way={p === strengthTraining ? "gym" : "online"} />{p.name}</span></Link>)}</div>
          <div className="ctaband card">
            <div><h2>Strength starts with one rep.</h2><p>{gym ? "Visit a branch. Meet a coach." : "Tell a coach your goal."}</p></div>
            <Link className="pill red" href={gym ? "/gym-training#book" : talk}>{gym ? "Book a visit" : "Talk to a coach"}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const onlineSteps = [
  ["Assess", "You share your goal, training history and equipment. Your coach sets your starting point."],
  ["Build", "You train to a written plan, on your own schedule. Load goes up only when form holds."],
  ["Adjust", "You check in every week. Your coach reviews it and updates the plan."],
];
