import type { Metadata } from "next";
import Link from "next/link";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { HeroFacts, PageHero } from "@/components/parts";
import { getBranches, getFacts } from "@/lib/data";
import { clock, directionsUrl, displayPhone, hoursText, sharedHours } from "@/lib/format";

export const metadata: Metadata = { title: "Contact", description: "Ask LMF a question about gym training or online coaching." };

export default async function Contact() {
  const [facts, branches] = await Promise.all([getFacts(), getBranches()]);
  const hours = sharedHours(branches);
  return (
    <div className="flow">
      <PageHero crumb={<><Link href="/">Home</Link> / Contact</>} title={["Talk", "to us"]}
        sub="Ask about training, plans or a visit."
        aside={
          <HeroFacts facts={[
            facts.phone && { value: <a href={`tel:${facts.phone}`}>{displayPhone(facts.phone)}</a>, label: "call the desk" },
            hours && { value: clock(hours.opens), label: `to ${clock(hours.closes)}, every day` },
          ]} />
        }
      />
      <section className="band">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Contact</div>
            <h2>One question. One answer.</h2>
            {branches.length > 0 && (
              <div className="steps plain">
                {branches.map((b) => (
                  <div key={b.id}>
                    <h3>{b.name}</h3>
                    <p>{b.area}. {hoursText(b.opens_at, b.closes_at)}. <a href={directionsUrl(b.maps_query)} target="_blank" rel="noopener noreferrer">Directions</a></p>
                  </div>
                ))}
              </div>
            )}
            <TalkLine phone={false} />
          </div>
          <LeadFormSection variant="enquiry" />
        </div>
      </section>
    </div>
  );
}
