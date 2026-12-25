import { ActionForm } from "@/components/action-form";
import type { AdminPlan, PaymentRow } from "@/lib/admin";
import { sendLink } from "@/lib/admin-actions";
import { rupees } from "@/lib/format";
import type { ClientRow } from "@/lib/portal";

export const monthName = (month: string) => new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01`));

const words = { paid: ["on", "Paid"], due: ["out", "Due"], failed: ["warn", "Failed"], refunded: ["ghost", "Refunded"] } as const;
export const PaymentStatus = ({ payment: p }: { payment: PaymentRow }) =>
  p.refund_asked ? <span className="st out">Refund asked</span> : <span className={`st ${words[p.status][0]}`}>{words[p.status][1]}</span>;

/** Makes a link to LMF's own order summary. The client accepts the waiver there before paying. */
export function LinkForm({ clients, plans, client, plan, id = "l" }: { clients?: ClientRow[]; client?: ClientRow; plans: AdminPlan[]; plan?: string | null; id?: string }) {
  const onSale = plans.filter((p) => p.active && p.price_inr);
  if (!onSale.length) return <p className="soft">No plan is on sale. Switch one on under Plans and pricing.</p>;
  return (
    <ActionForm action={sendLink} className="stack" label="Send a payment link">
      {client ? <input type="hidden" name="client" value={client.id} /> : (
        <div className="fld"><label htmlFor={`${id}-client`}>Client</label><select className="inp" id={`${id}-client`} name="client" required defaultValue=""><option value="" disabled>Choose</option>{clients?.filter((c) => c.status !== "inactive").map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone ?? c.email}</option>)}</select></div>
      )}
      <div className="fld"><label htmlFor={`${id}-plan`}>Plan</label><select className="inp" id={`${id}-plan`} name="plan" defaultValue={onSale.some((p) => p.id === plan) ? plan! : onSale[0].id}>{onSale.map((p) => <option key={p.id} value={p.id}>{p.name} · {rupees(p.price_inr!)}</option>)}</select></div>
      <button className="pill red sm">Make the link</button>
      <p className="note2" style={{ margin: 0 }}>The link opens the order summary. The client accepts the waiver there before paying.</p>
    </ActionForm>
  );
}
