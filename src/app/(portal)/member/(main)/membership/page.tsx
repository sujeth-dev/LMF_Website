import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ClientStatus } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { getCheckout } from "@/lib/checkout";
import { getPlans } from "@/lib/data";
import { longDate, months, rupees } from "@/lib/format";
import { getMemberHome, getMembership } from "@/lib/member";
import { askAdmin } from "@/lib/member-actions";
import { hasPlan } from "@/lib/portal";

export const metadata: Metadata = { title: "Membership" };

const asked: Record<string, string> = { pause: "Pause", refund: "Refund", plan_change: "Plan change" };
const answer: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Not approved" };
const statusText = { paid: "Paid", due: "Pending", failed: "Failed", refunded: "Refunded" };

export default async function MembershipPage() {
  const viewer = await requireMember();
  const [m, plans, checkout, { me, requests }] = await Promise.all([getMembership(), getPlans(), getCheckout(), getMemberHome(viewer.id)]);
  const refundable = m.payments.filter((p) => p.status === "paid");
  const swaps = plans.filter((p) => p.type === "online" && p.price_inr && p.id !== m.current?.plan_id);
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
          <ClientStatus client={me} />
        </div>
        {m.current && (
          <div className="kv">
            <div><small>Started</small><b>{longDate(m.current.starts_on)}</b></div>
            <div><small>Ends</small><b>{longDate(m.current.ends_on)}</b></div>
            <div><small>Days left</small><b>{me.days_left}</b></div>
            <div><small>Trainer</small><b>{me.trainer_name ?? "Not assigned yet"}</b></div>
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
              <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th><th><span className="sr">Receipt</span></th></tr></thead>
              <tbody>
                {m.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{longDate(p.created_at)}</td><td>{m.plan(p.plan)?.name ?? "–"}</td><td>{rupees(p.amount_inr)}</td>
                    <td><span className={`st ${p.status === "paid" ? "out" : p.status === "failed" ? "warn" : "ghost"}`}>{statusText[p.status]}</span></td>
                    <td className="r">{(p.status === "paid" || p.status === "refunded") && <a className="pill sm" href={`/files/receipt/${p.id}`}>Receipt<span className="sr"> for {longDate(p.created_at)}</span></a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="note2">No payments yet.</p>}
      </section>
      <section className="panel card mt">
        <div className="pl"><h2>Your details</h2></div>
        <div className="kv"><div><small>Name</small><b>{viewer.name}</b></div><div><small>Email</small><b className="wrapany">{viewer.email ?? "–"}</b></div><div><small>Phone</small><b>{viewer.phone ?? "–"}</b></div></div>
        <Link className="pill sm" style={{ marginTop: 18 }} href="/member/profile">Edit profile details</Link>
      </section>
      <section className="panel card mt">
        <h2 className="pl">Ask LMF</h2>
        {requests.length > 0 && (
          <div className="rows" style={{ marginBottom: 14 }}>
            {requests.map((r) => <div key={r.id}><span>{asked[r.type]} · {longDate(r.created_at)}</span><span>{answer[r.status]}</span></div>)}
          </div>
        )}
        <div className="folds">
          {hasPlan(me) && (
            <details>
              <summary>Pause my plan</summary>
              <ActionForm action={askAdmin} className="stack" label="Pause my plan">
                <input type="hidden" name="type" value="pause" />
                <div className="fld"><label htmlFor="days">For how many days?</label><input className="inp" id="days" name="days" type="number" min={1} max={90} required /></div>
                <div className="fld"><label htmlFor="pause-reason">Reason (optional)</label><input className="inp" id="pause-reason" name="reason" maxLength={500} /></div>
                <button className="pill sm">Send request</button>
              </ActionForm>
            </details>
          )}
          {hasPlan(me) && swaps.length > 0 && (
            <details>
              <summary>Move to another program</summary>
              <ActionForm action={askAdmin} className="stack" label="Move to another program">
                <input type="hidden" name="type" value="plan_change" />
                <div className="fld"><label htmlFor="swap">Plan</label><select className="inp" id="swap" name="plan">{swaps.map((p) => <option key={p.id} value={p.id}>{p.name} · {rupees(p.price_inr!)}</option>)}</select></div>
                <div className="fld"><label htmlFor="swap-reason">Anything we should know? (optional)</label><input className="inp" id="swap-reason" name="reason" maxLength={500} /></div>
                <button className="pill sm">Send request</button>
              </ActionForm>
            </details>
          )}
          {refundable.length > 0 && (
            <details>
              <summary>Ask for a refund</summary>
              <ActionForm action={askAdmin} className="stack" label="Ask for a refund">
                <input type="hidden" name="type" value="refund" />
                <div className="fld"><label htmlFor="pay">Payment</label><select className="inp" id="pay" name="payment">{refundable.map((p) => <option key={p.id} value={p.id}>{rupees(p.amount_inr)} · {longDate(p.created_at)}</option>)}</select></div>
                <div className="fld"><label htmlFor="refund-reason">Reason</label><input className="inp" id="refund-reason" name="reason" maxLength={500} required /></div>
                <button className="pill sm">Send request</button>
              </ActionForm>
            </details>
          )}
        </div>
        <p className="note2">An admin looks at every request.</p>
      </section>
    </>
  );
}
