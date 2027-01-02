import { PortalShell } from "@/components/portal-shell";
import { requireRole } from "@/lib/auth";
import { getNumbers } from "@/lib/portal";

export default async function TrainerLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRole("trainer");
  const n = await getNumbers();
  return (
    <PortalShell
      viewer={viewer}
      nav={[
        { href: "/trainer", label: "Dashboard", icon: "home" },
        { href: "/trainer/clients", label: "My clients", icon: "group-class" },
        { href: "/trainer/plans", label: "Plans", icon: "dumbbell" },
        { href: "/trainer/check-ins", label: "Check-ins", icon: "weigh-in", count: n.to_review, urgent: true },
        { href: "/trainer/attendance", label: "Attendance", icon: "progress" },
      ]}
    >
      {children}
    </PortalShell>
  );
}
