import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { longDate, today } from "@/lib/format";
import { getClients, must, portalDb, type CheckIn, type WorkoutPlan } from "@/lib/portal";
import { toDo, type Work } from "@/lib/to-do";
import { finishWork } from "@/lib/trainer-actions";

export const metadata: Metadata = { title: "Trainer dashboard" };

const WorkLink = ({ work: w }: { work: Work }) =>
  w.href.startsWith("/") ? <Link href={w.href}>{w.text}</Link> : w.href.startsWith("tel:") ? <a href={w.href}>{w.text}</a> : <a href={w.href} target="_blank" rel="noreferrer">{w.text}</a>;

export default async function TrainerDashboard() {
  await requireRole("trainer");
  const db = await portalDb();
  const [clients, plans, waiting, calls, done] = await Promise.all([
    getClients(),
    must<Pick<WorkoutPlan, "client_id" | "type" | "starts_on">[]>(db.from("workout_plans").select("client_id,type,starts_on")),
    must<Pick<CheckIn, "id" | "client_id">[]>(db.from("check_ins").select("id,client_id").is("reviewed_at", null).order("week_start")),
    must<{ check_in_id: string; client_id: string }[]>(db.from("check_in_reviews").select("check_in_id,client_id").eq("result", "call").order("reviewed_at", { ascending: false })),
    must<{ client_id: string; task: string }[]>(db.from("trainer_done").select("client_id,task").order("done_at", { ascending: false })),
  ]);
  const rows = toDo(clients, plans, waiting, calls, done, today());
  return (
    <>
      <Top small={longDate(today())} title="Dashboard" />
      <section className="panel card">
        {rows.length ? (
          <table className="tbl plain work">
            <thead><tr><th>Client</th><th>Plan</th><th>Work to do</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><b><Link href={`/trainer/clients/${r.id}`}>{r.name}</Link></b></td>
                  <td>{r.plan}</td>
                  <td>
                    {r.work.length ? (
                      <ul>
                        {r.work.map((w) => (
                          <li key={w.key ?? w.href}>
                            <WorkLink work={w} />
                            {w.key && <ActionForm action={finishWork.bind(null, r.id, w.key)} label={`${w.text}, ${r.name}`}><button className="mini">Mark done</button></ActionForm>}
                          </li>
                        ))}
                      </ul>
                    ) : <span className="muted">None</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="soft">LMF has not assigned you a client yet.</p>}
      </section>
    </>
  );
}
