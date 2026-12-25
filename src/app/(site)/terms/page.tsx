import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/parts";
import { getLegalText } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";

export const metadata: Metadata = { title: "Terms & Conditions", robots: { index: false, follow: false } };

export default async function Terms() {
  const text = await getLegalText("terms");
  if (!text && !showPlaceholders()) notFound();
  return (
    <>
      <PageHero crumb={<><Link href="/">Home</Link> / Terms &amp; Conditions</>} title={["The", "terms"]} />
      <section className="band">
        <div className="wrap">
          <article className="prose">
            <h2>{text?.title ?? "Awaiting LMF text"}</h2>
            {text
              ? text.body.split("\n\n").map((p) => <p key={p}>{p}</p>)
              : <p>LMF has not supplied the Terms &amp; Conditions yet. This page shows on previews only.</p>}
            {text && <p className="docmeta">Version {text.version}</p>}
          </article>
        </div>
      </section>
    </>
  );
}
