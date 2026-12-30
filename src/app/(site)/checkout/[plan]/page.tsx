import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { TalkLine } from "@/components/lead-section";
import { WayTag } from "@/components/way";
import { getViewer } from "@/lib/auth";
import { getCheckout, getLink, getSellablePlan } from "@/lib/checkout";
import { clientHash } from "@/lib/client-hash";
import type { CheckoutState } from "@/lib/checkout-actions";
import { months } from "@/lib/format";

export const metadata: Metadata = { title: "Checkout" };

export default async function Checkout({ params, searchParams }: { params: Promise<{ plan: string }>; searchParams: Promise<{ link?: string }> }) {
  const plan = await getSellablePlan((await params).plan);
  if (!plan) notFound();
  const linkId = (await searchParams).link;
  const link = linkId ? await getLink(linkId, plan.id) : null;
  const [setup, viewer] = await Promise.all([getCheckout(), getViewer()]);
  const member = viewer?.role === "client" && viewer.email && viewer.phone ? viewer : null;

  let initial: CheckoutState = { step: "details", details: {} };
  if (setup && member) {
    const details = { name: member.name, email: member.email!, phone: member.phone! };
    const { data } = await setup.db.rpc("quote_checkout", {
      p_plan_slug: plan.slug, p_code: null, p_phone: member.phone, p_provider: setup.provider.id, p_client_hash: await clientHash(),
    });
    initial = data && !data.error ? { step: "review", details, quote: data, code: "", requestId: crypto.randomUUID() } : { step: "details", details };
  }

  return (
    <section className="band">
      <div className="wrap split">
        <div>
          <div className="crumb"><Link href={`/programs?program=${plan.program_slug}#online`}>Programs</Link> / Checkout</div>
          <WayTag way="online" />
          <h1 style={{ fontSize: "clamp(34px,5vw,64px)", marginTop: 18 }}>{plan.name.split(",")[0]}.</h1>
          <p style={{ marginTop: 14, fontWeight: 700 }}>{months(plan.duration_months)} of online coaching</p>
          <ul className="for">{plan.inclusions.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="fineprint">Online plans are for people aged 18 and over. No automatic renewal.</p>
          {plan.is_placeholder && <p className="fineprint">Test price. LMF has not confirmed online prices.</p>}
          <TalkLine />
        </div>
        {linkId && !link ? (
          <div className="formcard card">
            <h2 style={{ fontSize: 26 }}>This link has expired</h2>
            <p className="formnote">Please ask LMF for a new payment link. Nothing was charged.</p>
          </div>
        ) : setup ? (
          <CheckoutForm
            planSlug={plan.slug}
            linkId={link?.id ?? null}
            isMember={!!member}
            initial={initial}
            waiver={{ version: setup.waiver.version, title: setup.waiver.title, body: setup.waiver.body, label: setup.waiver.consent_label! }}
            termsVersion={setup.terms.version}
          />
        ) : (
          <div className="formcard card">
            <h2 style={{ fontSize: 26 }}>Online payment is not open yet</h2>
            <p className="formnote">A coach can help you start. No payment is taken here.</p>
            <Link className="pill red" href={`/online-coaching?program=${plan.program_slug}#coach`}>Talk to a coach</Link>
          </div>
        )}
      </div>
    </section>
  );
}
