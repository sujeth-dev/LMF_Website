import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Top } from "@/components/portal-parts";
import { getOnlinePlans, getTrainers } from "@/lib/admin";
import { decide } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { longDate, plural, rupees } from "@/lib/format";
import { getClients, hasPlan, must, portalDb } from "@/lib/portal";

export const metadata: Metadata = { title: "Pending actions" };

type Kind = "signup" | "plan_change" | "pause" | "refund";
type Row = { id: string; type: Kind; client_id: string; plan_id: string | null; payment_id: string | null; pause_days: number | null; reason: string; status: "pending" | "approved" | "rejected"; created_at: string; decided_at: string | null };
const groups: { type: Kind; title: string; text: string }[] = [
  { type: "signup", title: "New sign-ups", text: "Already paid. Check the details and give them a trainer" },
  { type: "plan_change", title: "Plan changes", text: "Approving shows the client a payment button for the new plan" },
  { type: "pause", title: "Pause requests", text: "Approving pauses the plan from today and moves its end date" },
  { type: "refund", title: "Refund requests", text: "Approving sends the full refund. The plan keeps running until you end it" },
];

export default async function Pending() {
  await requireRole("admin");
  const db = await portalDb();
  const [rows, past, clients, trainers, plans] = await Promise.all([
    must<Row[]>(db.from("pending_actions").select("*").eq("status", "pending").order("created_at").limit(200)),
    must<Row[]>(db.from("pending_actions").select("*").neq("status", "pending").order("decided_at", { ascending: false }).limit(10)),
    getClients(), getTrainers(), getOnlinePlans(),
  ]);
  const refunds = rows.filter((r) => r.payment_id).map((r) => r.payment_id!);
  const amounts = refunds.length ? await must<{ id: string; amount_inr: number }[]>(db.from("payments").select("id,amount_inr").in("id", refunds)) : [];
  const client = (id: string) => clients.find((c) => c.id === id);
  const about = (r: Row) => ({
    signup: client(r.client_id)?.goal ? `Goal: ${client(r.client_id)!.goal}` : "Profile not filled in yet",
    plan_change: `Wants ${plans.find((p) => p.id === r.plan_id)?.name ?? "another plan"}`,
    pause: `Wants ${plural(r.pause_days ?? 0, "day")} off`,
    refund: `Wants ${rupees(amounts.find((a) => a.id === r.payment_id)?.amount_inr ?? 0)} back`,
  })[r.type];
  const free = trainers.filter((t) => t.active).map((t) => ({ ...t, count: clients.filter((c) => c.trainer_id === t.id && hasPlan(c)).length }));
  return (
    <>
      <Top small="Approve or reject each request" title="Pending actions." />
      {!rows.length && <section className="panel card"><p className="soft">Nothing is waiting for you.</p></section>}
      <div className="g">
        {groups.map((g) => {
          const list = rows.filter((r) => r.type === g.type);
          return list.length > 0 && (
            <section className="card pact panel0" key={g.type}>
              <div className="pacth"><h2>{g.title} ({list.length})</h2><span>{g.text}</span></div>
              {list.map((r) => {
                const c = client(r.client_id);
                return (
                  <div key={r.id}>
                    <div><b><Link href={`/admin/clients?id=${r.client_id}#client`}>{c?.name ?? "Client"}</Link></b><span className="meth">{c?.plan_name}</span><span>{about(r)}</span>{r.reason && <span>“{r.reason}”</span>}</div>
                    <small className="when2">{longDate(r.created_at)}</small>
                    <div className="bt">
                      <ActionForm action={decide.bind(null, r.id, false)} confirm={g.type === "signup" ? `Reject ${c?.name}'s sign-up? This only closes the check. End the plan or refund it from their client page.` : `Reject this request from ${c?.name}?`}><button className="pill sm ghost">Reject</button></ActionForm>
                      <ActionForm action={decide.bind(null, r.id, true)} className="apf" label={`Approve for ${c?.name}`} confirm={g.type === "refund" ? `Send this refund to ${c?.name}? This cannot be undone.` : undefined}>
                        {g.type === "signup" && <select className="inp sm" name="trainer" aria-label={`Trainer for ${c?.name}`} defaultValue=""><option value="">Trainer later</option>{free.map((t) => <option key={t.id} value={t.id}>{t.display_name} ({t.count}/{t.capacity})</option>)}</select>}
                        <button className="pill sm wht">Approve</button>
                      </ActionForm>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {past.length > 0 && (
        <section className="panel card mt">
          <h2 className="pl">Decided lately</h2>
          <div className="rows">{past.map((r) => <div key={r.id}><span>{client(r.client_id)?.name ?? "Client"} · {groups.find((g) => g.type === r.type)!.title.replace(/s$/, "").toLowerCase()}</span><span>{r.status === "approved" ? "Approved" : "Rejected"}{r.decided_at && ` · ${longDate(r.decided_at)}`}</span></div>)}</div>
        </section>
      )}
    </>
  );
}
