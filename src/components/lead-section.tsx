import { Suspense } from "react";
import { getBranches, getFacts } from "@/lib/data";
import { displayPhone, whatsappUrl } from "@/lib/format";
import { LeadForm } from "./lead-form";

/** Form with the data it needs. Suspense keeps the page itself static. */
export async function LeadFormSection({ variant }: { variant: "visit" | "enquiry" | "coach" }) {
  const [facts, branches] = await Promise.all([getFacts(), getBranches()]);
  return (
    <Suspense fallback={<div className="formcard card" style={{ minHeight: 520 }} />}>
      <LeadForm
        variant={variant}
        branches={branches.map(({ slug, name }) => ({ slug, name }))}
        phone={facts.phone ? { href: `tel:${facts.phone}`, label: displayPhone(facts.phone) } : undefined}
      />
    </Suspense>
  );
}

export async function TalkLine() {
  const facts = await getFacts();
  const wa = whatsappUrl(facts.whatsapp, "Hi LMF, I would like to know more.");
  if (!facts.phone && !wa) return null;
  return (
    <p className="talk">
      Prefer to talk?{" "}
      {facts.phone && <a href={`tel:${facts.phone}`}>Call {displayPhone(facts.phone)}</a>}
      {facts.phone && wa && " or "}
      {wa && <a href={wa} target="_blank" rel="noopener noreferrer">message on WhatsApp</a>}
    </p>
  );
}
