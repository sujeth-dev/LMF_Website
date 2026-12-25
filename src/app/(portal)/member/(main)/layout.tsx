import { PortalShell } from "@/components/portal-shell";
import { requireMember } from "@/lib/auth";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      viewer={await requireMember()}
      nav={[
        { href: "/member", label: "Dashboard", icon: "home" },
        { href: "/member/plan", label: "My plan", icon: "dumbbell" },
        { href: "/member/progress", label: "Progress", icon: "progress" },
        { href: "/member/membership", label: "Membership", icon: "membership" },
      ]}
    >
      {children}
    </PortalShell>
  );
}
