import type { Metadata } from "next";
import { ActionForm, AutoSubmit } from "@/components/action-form";
import { Top } from "@/components/portal-parts";
import { getOnlinePlans, type AdminPlan } from "@/lib/admin";
import { addCode, addPlan, savePlanDetails, switchCode, switchPlan } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { longDate, months, plural, rupees, today } from "@/lib/format";
import { getClients, hasPlan, must, portalDb } from "@/lib/portal";
import { onlinePrograms } from "@/content/programs";

export const metadata: Metadata = { title: "Plans and pricing" };

type Code = { id: string; code: string; percent_off: number | null; amount_off_inr: number | null; valid_to: string | null; usage_limit: number | null; active: boolean; used: number };

const Fields = ({ id, plan }: { id: string; plan?: AdminPlan }) => (
  <>
    <div className="fld"><label htmlFor={`${id}-price`}>Price in rupees</label><input className="inp" id={`${id}-price`} name="price" type="number" min={1} max={1000000} defaultValue={plan?.price_inr ?? ""} required /></div>
    <div className="fld"><label htmlFor={`${id}-inc`}>What is included, one per line</label><textarea className="inp" id={`${id}-inc`} name="inclusions" defaultValue={plan?.inclusions.join("\n")} required /></div>
    <label className="check"><input type="checkbox" name="confirmed" value="yes" defaultChecked={plan ? !plan.is_placeholder : false} />LMF has confirmed this price. Only confirmed plans show on the live website.</label>
  </>
);
const Toggle = ({ on, label, action }: { on: boolean; label: string; action: React.ComponentProps<typeof ActionForm>["action"] }) => (
  <ActionForm action={action} key={String(on)}><AutoSubmit><label className="switch"><input type="checkbox" defaultChecked={on} aria-label={label} /><i /></label></AutoSubmit></ActionForm>
);

export default async function Plans() {
  await requireRole("admin");
  const db = await portalDb();
  const [plans, clients, codes] = await Promise.all([
    getOnlinePlans(), getClients(),
    must<Code[]>(db.from("discount_code_list").select("*").order("created_at", { ascending: false }).limit(200)),
  ]);
  const programs = onlinePrograms.map((p) => ({ ...p, plans: plans.filter((x) => x.program_slug === p.slug) }));
  return (
    <>
      <Top small="Online plans shown on the website and in checkout" title="Plans and pricing." />
      <details className="panel card addbox">
        <summary>Add a plan</summary>
        <ActionForm action={addPlan} className="stack" label="Add a plan">
          <div className="g g2">
            <div className="fld"><label htmlFor="np-program">Program</label><select className="inp" id="np-program" name="program">{onlinePrograms.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></div>
            <div className="fld"><label htmlFor="np-months">Length in months</label><input className="inp" id="np-months" name="months" type="number" min={1} max={24} required /></div>
          </div>
          <Fields id="np" />
          <button className="pill red sm">Add plan</button>
        </ActionForm>
      </details>
      <div className="pgrid">
        {programs.map((p) => {
          const count = clients.filter((c) => hasPlan(c) && c.program_slug === p.slug).length;
          return (
            <article className="pcard card" key={p.slug}>
              <div className="ph2"><div><h2>{p.name}</h2><span>{plural(count, "client")} now</span></div></div>
              {p.plans.map((x) => (
                <div className="planrow" key={x.id}>
                  <div className="pf"><div><b>{months(x.duration_months)}</b><span>{x.price_inr ? rupees(x.price_inr) : "No price yet"}{x.is_placeholder ? " · not confirmed" : ""}{x.active ? "" : " · off the website"}</span></div><Toggle on={x.active} label={`${x.name} on the website`} action={switchPlan.bind(null, x.id, !x.active)} /></div>
                  <details><summary>Edit {months(x.duration_months)}</summary><ActionForm action={savePlanDetails.bind(null, x.id)} className="stack" label={`Edit ${x.name}`} key={`${x.price_inr}${x.is_placeholder}${x.inclusions}`}><Fields id={x.id} plan={x} /><button className="pill sm">Save plan</button></ActionForm></details>
                </div>
              ))}
              {!p.plans.length && <p className="soft">No plans yet.</p>}
            </article>
          );
        })}
      </div>
      <p className="note2">A price change applies to new orders only. Current clients keep what they paid for.</p>
      <section className="panel card mt">
        <h2 className="pl">Discount codes</h2>
        <details className="addbox inner">
          <summary>Add a code</summary>
          <ActionForm action={addCode} className="stack" label="Add a code">
            <div className="g g5f">
              <div className="fld"><label htmlFor="c-code">Code</label><input className="inp" id="c-code" name="code" maxLength={30} required /></div>
              <div className="fld"><label htmlFor="c-amount">Discount</label><input className="inp" id="c-amount" name="amount" type="number" min={1} required /></div>
              <div className="fld"><label htmlFor="c-kind">In</label><select className="inp" id="c-kind" name="kind"><option value="percent">Percent</option><option value="rupees">Rupees</option></select></div>
              <div className="fld"><label htmlFor="c-limit">Uses (empty: no limit)</label><input className="inp" id="c-limit" name="limit" type="number" min={1} /></div>
              <div className="fld"><label htmlFor="c-until">Last day (optional)</label><input className="inp" id="c-until" name="until" type="date" /></div>
            </div>
            <button className="pill red sm">Add code</button>
          </ActionForm>
        </details>
        {codes.length ? (
          <div className="tblwrap" tabIndex={0} role="region" aria-label="Discount codes"><table className="tbl">
            <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Last day</th><th>On</th></tr></thead>
            <tbody>{codes.map((c) => (
              <tr key={c.id}><td><b className="code">{c.code}</b></td><td>{c.percent_off ? `${c.percent_off}%` : rupees(c.amount_off_inr!)} off any plan</td><td>{c.used}{c.usage_limit ? ` of ${c.usage_limit}` : ""}</td><td>{c.valid_to ? `${longDate(c.valid_to)}${c.valid_to < today() ? " (ended)" : ""}` : "None"}</td><td><Toggle on={c.active} label={`Code ${c.code}`} action={switchCode.bind(null, c.id, !c.active)} /></td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="soft">No codes yet.</p>}
      </section>
    </>
  );
}
