import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Avatar, Top } from "@/components/portal-parts";
import { getTrainers } from "@/lib/admin";
import { addTrainer, assignTrainer, setActive, setCapacity } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { plural, share } from "@/lib/format";
import { getClients, hasPlan } from "@/lib/portal";

export const metadata: Metadata = { title: "Trainers" };

export default async function Trainers() {
  await requireRole("admin");
  const [trainers, clients] = await Promise.all([getTrainers(), getClients()]);
  const waiting = clients.filter((c) => hasPlan(c) && !c.trainer_id);
  const load = (id: string) => clients.filter((c) => c.trainer_id === id && hasPlan(c)).length;
  const active = trainers.filter((t) => t.active);
  // The trainer with the most free places comes first in the list.
  const free = [...active].sort((a, b) => b.capacity - load(b.id) - (a.capacity - load(a.id)));
  return (
    <>
      <Top small={`${plural(active.length, "trainer")} · ${plural(clients.filter((c) => hasPlan(c) && c.trainer_id).length, "client")} assigned`} title="Trainers." />
      <details className="panel card addbox" open={!trainers.length}>
        <summary>Add a trainer</summary>
        <ActionForm action={addTrainer} className="stack" label="Add a trainer">
          <div className="g g3">
            <div className="fld"><label htmlFor="t-name">Name</label><input className="inp" id="t-name" name="name" required /></div>
            <div className="fld"><label htmlFor="t-email">Google email</label><input className="inp" id="t-email" name="email" type="email" required /></div>
            <div className="fld"><label htmlFor="t-phone">WhatsApp number</label><input className="inp" id="t-phone" name="phone" type="tel" required /></div>
            <div className="fld"><label htmlFor="t-title">Title</label><input className="inp" id="t-title" name="title" placeholder="Strength coach" maxLength={80} required /></div>
            <div className="fld"><label htmlFor="t-cap">Client limit</label><input className="inp" id="t-cap" name="capacity" type="number" min={0} max={500} defaultValue={30} required /></div>
          </div>
          <button className="pill red sm">Add trainer</button>
          <p className="note2" style={{ margin: 0 }}>They log in with this email or phone. Their clients see the number as a WhatsApp button.</p>
        </ActionForm>
      </details>
      <section className="panel card" id="waiting">
        <h2 className="pl">Clients without a trainer <span className="plm">Most free places first</span></h2>
        {waiting.length ? (
          <div className="asgl">{waiting.map((c) => (
            <ActionForm key={c.id} action={assignTrainer.bind(null, c.id)} className="asg" label={`Trainer for ${c.name}`}>
              <div className="who"><Avatar name={c.name} /><div><b>{c.name}</b><span>{[c.plan_name, c.goal].filter(Boolean).join(" · ")}</span></div></div>
              <select className="inp sm" name="trainer" aria-label={`Trainer for ${c.name}`} required defaultValue={free[0]?.id}>{free.map((t) => <option key={t.id} value={t.id}>{t.display_name} ({load(t.id)}/{t.capacity})</option>)}</select>
              <button className="pill sm" disabled={!free.length}>Assign</button>
            </ActionForm>
          ))}</div>
        ) : <p className="soft">Every client with a running plan has a trainer.</p>}
      </section>
      <div className="tgrid mt">
        {trainers.map((t) => {
          const count = load(t.id);
          return (
            <article className="tcard card" key={t.id}>
              <div className="who"><Avatar name={t.display_name} large /><div><h2 className="nm">{t.display_name}</h2><span>{t.title}</span></div></div>
              {t.active ? (
                <>
                  <div className="load"><div className="t"><span><b>{count}</b> of {t.capacity} clients</span>{count >= t.capacity && <span className="st out">Full</span>}</div><div className="bar s"><i style={{ width: `${share(count, t.capacity)}%` }} /></div></div>
                  <ActionForm action={setCapacity.bind(null, t.id)} className="capf" label={`Client limit for ${t.display_name}`} key={t.capacity}><label htmlFor={`cap-${t.id}`}>Limit</label><input className="inp" id={`cap-${t.id}`} name="capacity" type="number" min={0} max={500} defaultValue={t.capacity} /><button className="pill sm">Save</button></ActionForm>
                  <div className="tf"><Link className="pill sm" href={`/admin/clients?trainer=${t.id}`}>View clients</Link><ActionForm action={setActive.bind(null, t.user_id, false)} confirm={`Remove ${t.display_name}? They cannot log in, and their ${plural(count, "client")} will need a new trainer.`}><button className="danger">Remove trainer</button></ActionForm></div>
                </>
              ) : <div className="tf"><span className="st ghost">Removed</span><ActionForm action={setActive.bind(null, t.user_id, true)}><button className="pill sm">Bring back</button></ActionForm></div>}
            </article>
          );
        })}
      </div>
    </>
  );
}
