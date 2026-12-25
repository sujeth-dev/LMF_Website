import type { Metadata } from "next";
import Link from "next/link";
import { LeadFormSection, TalkLine } from "@/components/lead-section";
import { PageHero } from "@/components/parts";
import { getBranches } from "@/lib/data";
import { directionsUrl, hoursText } from "@/lib/format";

export const metadata: Metadata = { title: "Contact", description: "Ask LMF a question about gym training or online coaching." };

export default async function Contact() {
  const branches = await getBranches();
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Contact</>} title={["Talk", "to us"]} lead="Ask about training, plans or a visit." />
      <section className="band">
        <div className="wrap split">
          <div className="qd">
            <div className="eyebrow">Contact</div>
            <h2>One question. One answer.</h2>
            {branches.length > 0 && (
              <div className="steps">
                {branches.map((b, i) => (
                  <div key={b.id}>
                    <b>0{i + 1}</b><h3>{b.name}</h3>
                    <p>{b.area}. {hoursText(b.opens_at, b.closes_at)}. <a href={directionsUrl(b.maps_query)} target="_blank" rel="noopener noreferrer">Directions</a></p>
                  </div>
                ))}
              </div>
            )}
            <TalkLine />
          </div>
          <LeadFormSection variant="enquiry" />
        </div>
      </section>
    </>
  );
}
