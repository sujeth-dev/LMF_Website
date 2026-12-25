import { PortalShell } from "@/components/portal-shell";
import { requireMember } from "@/lib/auth";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      viewer={await requireMember()}
      nav={[
        { href: "/member", label: "Home", icon: "home" },
        { href: "/member/membership", label: "Membership", icon: "membership" },
      ]}
    >
      {children}
    </PortalShell>
  );
}
