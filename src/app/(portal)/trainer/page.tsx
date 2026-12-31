import type { Metadata } from "next";
import Link from "next/link";
import { Top } from "@/components/portal-parts";
import { ToDoList } from "@/components/to-do-list";
import { requireRole } from "@/lib/auth";
import { longDate, plural, today } from "@/lib/format";
import { getClients, getNumbers, must, portalDb, type CheckIn, type WorkoutPlan } from "@/lib/portal";
import { toDo } from "@/lib/to-do";

export const metadata: Metadata = { title: "Today" };

export default async function TrainerToday() {
  await requireRole("trainer");
  const db = await portalDb();
  const [n, clients, plans, waiting] = await Promise.all([
    getNumbers(), getClients(),
    must<Pick<WorkoutPlan, "client_id" | "type" | "starts_on">[]>(db.from("workout_plans").select("client_id,type,starts_on")),
    must<Pick<CheckIn, "id" | "client_id" | "week_start">[]>(db.from("check_ins").select("id,client_id,week_start").is("reviewed_at", null).order("week_start").order("created_at").limit(30)),
  ]);
  return (
    <>
      <Top small={longDate(today())} title="Today." />
      <div className="td">
        {clients.length ? <ToDoList groups={toDo(clients, plans, waiting, today())} /> : <section className="panel card"><p className="soft">LMF has not assigned you a client yet.</p></section>}
        {clients.length > 0 && <p className="note2"><Link href="/trainer/clients">{plural(n.clients, "client")}</Link>, {n.active} with a running plan.</p>}
      </div>
    </>
  );
}
