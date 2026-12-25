import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/parts";
import { getLegalText } from "@/lib/data";

export const metadata: Metadata = { title: "Health Disclaimer", description: "What to know about your health before you train with LMF." };

export default async function HealthDisclaimer() {
  const text = await getLegalText("waiver");
  if (!text) notFound();
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Health Disclaimer</>} title={["Train", "safely"]} />
      <section className="band">
        <div className="wrap">
          <article className="prose">
            <h2>{text.title}</h2>
            {text.body.split("\n\n").map((p) => <p key={p}>{p}</p>)}
            <p className="docmeta">Version {text.version}. You are asked to agree to this before any online payment.</p>
          </article>
        </div>
      </section>
    </>
  );
}
