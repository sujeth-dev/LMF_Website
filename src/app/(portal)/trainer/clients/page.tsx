import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, ClientStatus, Tabs, Top } from "@/components/portal-parts";
import { requireRole } from "@/lib/auth";
import { shortDate, whatsappUrl } from "@/lib/format";
import { getClients, hasPlan, isEnding, type ClientRow } from "@/lib/portal";

export const metadata: Metadata = { title: "My clients" };

const views: Record<string, { text: string; is: (c: ClientRow) => boolean }> = {
  all: { text: "All", is: () => true },
  active: { text: "Active", is: (c) => c.status === "active" },
  ending: { text: "Ending", is: isEnding },
  missed: { text: "Missed", is: (c) => c.status === "active" && c.missed_last },
  ended: { text: "Ended", is: (c) => !hasPlan(c) },
};

export default async function Clients({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  await requireRole("trainer");
  const { show = "all", q = "" } = await searchParams;
  const all = await getClients();
  const view = views[show] ? show : "all";
  const rows = all.filter((c) => views[view].is(c) && c.search.includes(q.trim().toLowerCase()));
  return (
    <>
      <Top small="Only clients assigned to you are shown" title="My clients." />
      <div className="tools">
        <form className="search" role="search">
          {view !== "all" && <input type="hidden" name="show" value={view} />}
          <img src="/brand/icons/white/search.svg" alt="" /><input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by name or phone" aria-label="Search clients" />
        </form>
        <Tabs label="Status" items={Object.entries(views).map(([k, v]) => ({ href: `/trainer/clients?show=${k}`, text: `${v.text} ${all.filter(v.is).length}`, on: k === view }))} />
      </div>
      {rows.length ? (
        <div className="cgrid">
          {rows.map((c) => {
            const chat = whatsappUrl(c.phone ?? undefined, `Hi ${c.name.split(" ")[0]}, this is your LMF trainer.`);
            return (
              <article className="client card" key={c.id}>
                <div className="h"><Avatar name={c.name} /><div><h2 className="cn"><Link href={`/trainer/clients/${c.id}`}>{c.name}</Link></h2><span>{c.plan_name}</span></div><ClientStatus client={c} /></div>
                <div className="kv">
                  <div><small>Days left</small><b>{c.days_left}</b></div>
                  <div><small>Valid until</small><b>{c.ends_on ? shortDate(c.ends_on) : "–"}</b></div>
                  <div><small>Last check-in</small><b>{c.last_check_in ? shortDate(c.last_check_in) : "None yet"}</b></div>
                </div>
                {chat && <a className="pill sm" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>}
              </article>
            );
          })}
        </div>
      ) : <div className="panel card"><p className="soft">{all.length ? "No client matches this." : "LMF has not assigned you a client yet."}</p></div>}
    </>
  );
}
