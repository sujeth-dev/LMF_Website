import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getCheckout } from "@/lib/checkout";
import { getPlans } from "@/lib/data";
import { longDate, months, rupees } from "@/lib/format";
import { getMembership } from "@/lib/member";

export const metadata: Metadata = { title: "Membership" };

const statusText = { paid: "Paid", due: "Pending", failed: "Failed", refunded: "Refunded" };

export default async function MembershipPage() {
  await requireMember();
  const [m, plans, checkout] = await Promise.all([getMembership(), getPlans(), getCheckout()]);
  const plan = m.plan(m.current?.plan_id);
  const onSale = checkout ? plans.filter((p) => p.type === "online" && p.price_inr) : [];
  const again = onSale.find((p) => p.id === (m.next.at(-1) ?? m.current ?? m.last)?.plan_id);
  const others = onSale.filter((p) => p !== again && p.program_slug === (again ?? plan)?.program_slug);
  return (
    <>
      <div className="top"><div className="qd"><small>Plan, dates and payments</small><h1>Membership.</h1></div></div>
      <section className="panel card">
        <div className="pl" style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: "clamp(20px,2vw,28px)", color: "var(--white)", letterSpacing: 0 }}>{plan?.name.replace(",", " ·") ?? "No active plan"}</h2>
          {m.current && <span className="st on">{m.current.status} · {m.daysLeft} days left</span>}
        </div>
        {m.current && (
          <div className="kv">
            <div><small>Started</small><b>{longDate(m.current.starts_on)}</b></div>
            <div><small>Ends</small><b>{longDate(m.current.ends_on)}</b></div>
            <div><small>Trainer</small><b>Not assigned yet</b></div>
          </div>
        )}
        {m.next.map((n) => (
          <p className="note2" key={n.id}>Next: {m.plan(n.plan_id)?.name ?? "Online coaching"}, {longDate(n.starts_on)} to {longDate(n.ends_on)}</p>
        ))}
      </section>
      {onSale.length > 0 && (
        <div className="g g-37 mt">
          {again && (
            <section className="panel card renew">
              <h2 className="pl">Renew membership</h2>
              <p>Repeat {again.name}. {m.endsOn ? "It starts the day after your paid time ends." : "It starts today."}</p>
              <div className="price">{rupees(again.price_inr!)}</div>
              <Link className="pill dark block" style={{ marginTop: 22 }} href={`/checkout/${again.slug}`}>Renew</Link>
            </section>
          )}
          <section className="panel card">
            <h2 className="pl">Change plan</h2>
            <p style={{ color: "#C9CDD2", marginBottom: 16 }}>Pick another length{m.endsOn ? ". It starts the day after your paid time ends, so you lose nothing." : "."}</p>
            <div className="choose">
              {others.map((p) => (
                <Link key={p.id} className="opt" href={`/checkout/${p.slug}`}><small>{months(p.duration_months)}</small><b>{rupees(p.price_inr!)}</b></Link>
              ))}
            </div>
            <p className="note2"><Link href="/online-coaching#plans">See every program</Link></p>
          </section>
        </div>
      )}
      <section className="panel card mt">
        <h2 className="pl">Payment history</h2>
        {m.payments.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Payment history">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {m.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{longDate(p.created_at)}</td><td>{m.plan(p.plan)?.name ?? "–"}</td><td>{rupees(p.amount_inr)}</td>
                    <td><span className={`st ${p.status === "paid" ? "out" : p.status === "failed" ? "warn" : "ghost"}`}>{statusText[p.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="note2">No payments yet.</p>}
      </section>
    </>
  );
}
