import type { Metadata } from "next";
import { PortalShell } from "@/components/portal-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin portal" };

/** The login and the guard are real; the pages arrive in Phase 3. */
export default async function AdminHome() {
  const viewer = await requireRole("admin");
  return (
    <PortalShell viewer={viewer} nav={[{ href: "/admin", label: "Overview", icon: "home" }]}>
      <div className="top"><div className="qd"><small>Admin portal</small><h1>Hello, {viewer.name.split(" ")[0]}.</h1></div></div>
      <section className="panel card"><p style={{ color: "#C9CDD2" }}>Your login works. The admin pages are being built.</p></section>
    </PortalShell>
  );
}
