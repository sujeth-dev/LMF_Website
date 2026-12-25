import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Tabs, Top } from "@/components/portal-parts";
import type { Lead, LeadStatus } from "@/lib/admin";
import { convertLead, moveLead, saveLeadNote } from "@/lib/admin-actions";
import { requireRole } from "@/lib/auth";
import { longDate, whatsappUrl } from "@/lib/format";
import { must, portalDb } from "@/lib/portal";
import { onlinePrograms } from "@/content/programs";

export const metadata: Metadata = { title: "Leads" };

const columns: { status: LeadStatus; title: string; text: string }[] = [
  { status: "new", title: "New", text: "Not contacted yet" },
  { status: "contacted", title: "Contacted", text: "Waiting on a reply" },
  { status: "trial", title: "Trial", text: "Trying LMF" },
  { status: "joined", title: "Joined", text: "Now clients" },
  { status: "lapsed", title: "Lapsed", text: "Plan ended, not renewed" },
];
const sources = { form: "Website form", chat: "Chat", coach_first: "Talk to a coach", lapsed: "Past client" };
const limit = 30;

const Move = ({ id, to, text }: { id: string; to: LeadStatus; text: string }) => <ActionForm action={moveLead.bind(null, id, to)}><button className="pill sm">{text}</button></ActionForm>;

function Card({ lead: l }: { lead: Lead }) {
  const chat = whatsappUrl(l.phone, `Hi ${l.name.split(" ")[0]}, this is LMF.`);
  const about = [onlinePrograms.find((p) => p.slug === l.program_slug)?.name ?? (l.interest === "gym" ? "Gym" : l.interest === "online" ? "Online coaching" : null), l.goal, l.preferred_time].filter(Boolean).join(" · ");
  return (
    <article className={`lead card ${l.status === "new" ? "hot" : ""}`}>
      <div className="lh"><h3 className="cn">{l.name}</h3><span className="when">{longDate(l.created_at)}</span></div>
      {about && <div className="lp">{about}</div>}
      <div><span className="chip sm">{sources[l.source]}</span></div>
      {l.message && <p>{l.message}</p>}
      <div className="la"><a className="pill sm" href={`tel:${l.phone}`}>Call</a>{chat && <a className="pill sm" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>}</div>
      {l.status === "joined" ? l.client_id && <Link className="pill sm" href={`/admin/clients?id=${l.client_id}`}>View client</Link> : (
        <div className="la">
          {(l.status === "new" || l.status === "lapsed") && <Move id={l.id} to="contacted" text="Mark contacted" />}
          {l.status === "contacted" && <Move id={l.id} to="trial" text="Start trial" />}
          {l.status !== "lapsed" && <Move id={l.id} to="lapsed" text="Mark lapsed" />}
        </div>
      )}
      <details><summary>{l.notes ? "Note" : "Add a note"}</summary>
        <ActionForm action={saveLeadNote.bind(null, l.id)} className="stack" label={`Note about ${l.name}`} key={l.notes}><textarea className="inp" name="notes" maxLength={1000} defaultValue={l.notes ?? ""} aria-label={`Note about ${l.name}`} /><button className="pill sm">Save note</button></ActionForm>
      </details>
      {l.status !== "joined" && !l.client_id && (
        <details><summary>Convert to client</summary>
          <ActionForm action={convertLead.bind(null, l.id)} className="stack" label={`Convert ${l.name}`}>
            {(["name", "email", "phone"] as const).map((f) => <div className="fld" key={f}><label htmlFor={`${l.id}-${f}`}>{f[0].toUpperCase() + f.slice(1)}</label><input className="inp" id={`${l.id}-${f}`} name={f} type={{ name: "text", email: "email", phone: "tel" }[f]} defaultValue={l[f] ?? ""} required /></div>)}
            <button className="pill red sm">Convert to client</button>
          </ActionForm>
        </details>
      )}
      {l.status !== "joined" && l.client_id && <Link className="pill sm" href={`/admin/clients?id=${l.client_id}`}>View client</Link>}
    </article>
  );
}

export default async function Leads({ searchParams }: { searchParams: Promise<{ q?: string; interest?: string }> }) {
  await requireRole("admin");
  const { q = "", interest = "" } = await searchParams;
  const db = await portalDb();
  const lists = await Promise.all(columns.map(({ status }) => {
    let query = db.from("leads").select("*").eq("status", status).order("created_at", { ascending: status === "new" }).limit(limit + 1);
    if (q.trim()) query = query.ilike("search", `%${q.trim().toLowerCase().replace(/[%_\\]/g, "\\$&")}%`);
    if (interest === "online" || interest === "gym") query = query.eq("interest", interest);
    return must<Lead[]>(query);
  }));
  const tab = (key: string, text: string) => ({ href: `/admin/leads?${new URLSearchParams({ ...(q && { q }), ...(key && { interest: key }) })}`, text, on: interest === key });
  return (
    <>
      <Top small="Enquiries from the website, and clients whose plan has lapsed" title="Leads." />
      <div className="tools">
        <form className="search" role="search">{interest && <input type="hidden" name="interest" value={interest} />}<img src="/brand/icons/white/search.svg" alt="" /><input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by name or phone" aria-label="Search leads" /></form>
        <Tabs label="Interest" items={[tab("", "All"), tab("online", "Online"), tab("gym", "Gym")]} />
      </div>
      <div className="kan">
        {columns.map((c, i) => (
          <section className="kcol" key={c.status} aria-labelledby={`k-${c.status}`}>
            <div className="kh"><h2 id={`k-${c.status}`}>{c.title}</h2><span className="cnt">{lists[i].length > limit ? `${limit}+` : lists[i].length}</span><small>{c.text}</small></div>
            {lists[i].slice(0, limit).map((l) => <Card key={l.id} lead={l} />)}
            {lists[i].length > limit && <p className="note2">Showing {limit}. Search to find others.</p>}
            {!lists[i].length && <p className="note2" style={{ padding: "0 4px 6px" }}>None.</p>}
          </section>
        ))}
      </div>
    </>
  );
}
