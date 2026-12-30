"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { onlinePrograms } from "@/content/programs";
import type { Plan } from "@/lib/data/types";
import { months, rupees } from "@/lib/format";
import { WayIcon, WayPanel, type Way } from "./way";

function PlanCard({ way, plan, label, href, action }: { way: Way; plan: Plan; label: string; href: string; action: string }) {
  const perMonth = plan.price_inr && Math.round(plan.price_inr / plan.duration_months);
  return (
    <article className={`plan card${plan.highlight ? " hl" : ""}`} data-plan={plan.slug}>
      {plan.highlight && <span className="tag">{plan.highlight}</span>}
      <small><WayIcon way={way} size={20} />{label}</small>
      <div className="pr">{plan.price_inr ? rupees(plan.price_inr) : "₹[Price]"}</div>
      {perMonth && <p className="per">{plan.duration_months === 1 ? "Pay monthly" : `${rupees(perMonth)} a month`}</p>}
      <ul>{plan.inclusions.map((x) => <li key={x}>{x}</li>)}</ul>
      <Link className={`pill sm ${plan.highlight ? "dark" : "red"}`} href={href} aria-label={`${action}: ${plan.name}`}>{action} →</Link>
    </article>
  );
}

export function GymPlans({ plans }: { plans: Plan[] }) {
  return (
    <div className="plans swipe">
      {plans.map((p) => (
        <PlanCard key={p.id} way="gym" plan={p} label={months(p.duration_months)} href="/gym-training#book" action="Enquire" />
      ))}
    </div>
  );
}

/** Every length of one online program. The button buys when checkout is open. */
export function ProgramPlans({ plans, name, checkout }: { plans: Plan[]; name: string; checkout: boolean }) {
  return plans.map((p) => (
    <PlanCard
      key={p.id}
      way="online"
      plan={p}
      label={`${name} · ${months(p.duration_months)}`}
      {...(checkout && p.price_inr
        ? { href: `/checkout/${p.slug}`, action: `Buy ${months(p.duration_months)}` }
        : { href: `/online-coaching?program=${p.program_slug}#coach`, action: "Talk to a coach" })}
    />
  ));
}

export function OnlinePlans({ plans, checkout }: { plans: Plan[]; checkout: boolean }) {
  const offered = onlinePrograms.filter((p) => plans.some((x) => x.program_slug === p.slug));
  const asked = useSearchParams().get("program");
  const [picked, setPicked] = useState<string | null>(null);
  const current = offered.find((p) => p.slug === (picked ?? asked)) ?? offered[0];
  const tabs = useRef<HTMLDivElement>(null);
  // On phones the program names sit in one row that swipes: keep the picked one in view.
  useEffect(() => {
    const show = () => {
      const row = tabs.current;
      const on = row?.querySelector<HTMLElement>("[aria-selected=true]");
      if (row && on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 18;
    };
    show();
    // The names get wider once the brand font arrives.
    document.fonts.ready.then(show);
  }, [current]);
  if (!current) return null;

  const onKey = (e: React.KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const i = (offered.indexOf(current) + move + offered.length) % offered.length;
    setPicked(offered[i].slug);
    (tabs.current?.children[i] as HTMLElement | undefined)?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Program" ref={tabs} onKeyDown={onKey}>
        {offered.map((p) => (
          <button key={p.slug} id={`tab-${p.slug}`} type="button" role="tab" aria-controls="online-plans" aria-selected={p === current} tabIndex={p === current ? 0 : -1} onClick={() => setPicked(p.slug)}>
            {p.name}
          </button>
        ))}
      </div>
      <div id="online-plans" role="tabpanel" aria-labelledby={`tab-${current.slug}`}>
        <div className="about-program card">
          <WayPanel way="online" />
          <div>
            <h3>{current.summary}</h3>
            <p>{current.detail}</p>
            <Link href={`/programs/${current.slug}`}>See how {current.name} works →</Link>
          </div>
          <div><small>Is this you?</small><ul>{current.forWho.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
        <div className="plans c3 swipe">
          <ProgramPlans plans={plans.filter((p) => p.program_slug === current.slug)} name={current.name} checkout={checkout} />
        </div>
      </div>
    </>
  );
}
