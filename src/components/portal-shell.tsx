import Link from "next/link";
import type { Viewer } from "@/lib/auth";
import { logOut } from "@/lib/auth-actions";
import { initials } from "@/lib/format";
import { Toasts } from "./action-form";
import { PortalNav, type NavItem } from "./portal-nav";

const labels = { client: "Member", trainer: "Trainer", admin: "Admin" };

export function PortalShell({ viewer, nav, children }: { viewer: Viewer; nav: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="app">
      <aside className="side">
        <Link className="brand" href="/" aria-label="LMF website"><img src="/brand/logos/lmf-symbol-red.svg" alt="" /><span>LMF</span></Link>
        <span className="chip role">{labels[viewer.role]} portal</span>
        <PortalNav label={`${labels[viewer.role]} portal`} items={nav} />
        <div className="me">
          <div className="who"><span className="av" aria-hidden="true">{initials(viewer.name)}</span><div><b>{viewer.name}</b><span>{labels[viewer.role]}</span></div></div>
          <form action={logOut}><button className="out">Log out →</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
      <Toasts />
    </div>
  );
}
