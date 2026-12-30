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

/** `phone={false}` where the page already shows the number. */
export async function TalkLine({ phone = true }: { phone?: boolean }) {
  const facts = await getFacts();
  const wa = whatsappUrl(facts.whatsapp, "Hi LMF, I would like to know more.");
  const number = phone ? facts.phone : null;
  if (!number && !wa) return null;
  return (
    <p className="talk">
      Prefer to talk?{" "}
      {number && <a href={`tel:${number}`}>Call {displayPhone(number)}</a>}
      {number && wa && " or "}
      {wa && <a href={wa} target="_blank" rel="noopener noreferrer">{number ? "message" : "Message"} on WhatsApp</a>}
    </p>
  );
}
