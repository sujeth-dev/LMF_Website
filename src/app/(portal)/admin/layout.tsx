import "@/styles/v5/admin.css";
import "@/styles/portal.css";
import { PortalShell } from "@/components/portal-shell";
import { getAdminNumbers } from "@/lib/admin";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRole("admin");
  const n = await getAdminNumbers();
  const pending = Object.values(n.pending).reduce((a, b) => a + b, 0);
  return (
    <div className="adm">
      <PortalShell
        viewer={viewer}
        nav={[
          { href: "/admin", label: "Overview", icon: "home" },
          { href: "/admin/leads", label: "Leads", icon: "message", count: n.new_leads },
          { href: "/admin/clients", label: "Clients", icon: "group-class" },
          { href: "/admin/plans", label: "Plans and pricing", icon: "price" },
          { href: "/admin/payments", label: "Payments", icon: "membership" },
          { href: "/admin/trainers", label: "Trainers", icon: "coach" },
          { href: "/admin/pending", label: "Pending", icon: "alert", count: pending, urgent: true },
          { href: "/admin/reports", label: "Reports", icon: "progress" },
        ]}
      >
        {children}
      </PortalShell>
    </div>
  );
}
