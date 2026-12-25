import type { Metadata } from "next";
import Link from "next/link";
import { BranchCards } from "@/components/branch-cards";
import { TalkLine } from "@/components/lead-section";
import { PageHero } from "@/components/parts";
import { getBranches, getFacts } from "@/lib/data";
import { gyms, JsonLd } from "@/lib/seo";
import { branchCount } from "@/lib/format";

export const metadata: Metadata = { title: "Locations", description: "Find LMF in Bengaluru: branches, timings and directions." };

export default async function Locations() {
  const [facts, branches] = await Promise.all([getFacts(), getBranches()]);
  return (
    <>
      {branches.length > 0 && <JsonLd data={gyms(branches, facts.phone)} />}
      <PageHero crumb={<><Link href="/">Home</Link> / Locations</>} title={branches.length > 1 ? ["Find your", "branch"] : ["Find", "us"]} lead={branches.length > 1 ? `${branchCount(branches.length)}. One standard.` : "A strength gym in Bengaluru."}>
        <div className="ctas"><Link className="pill red" href="/gym-training#book">Book a visit</Link></div>
      </PageHero>
      <section className="band">
        <div className="wrap">
          {branches.length > 0 ? <BranchCards branches={branches} phone={facts.phone} detailed /> : <p className="formnote">Call us for the address and timings.</p>}
          <TalkLine />
        </div>
      </section>
    </>
  );
}
