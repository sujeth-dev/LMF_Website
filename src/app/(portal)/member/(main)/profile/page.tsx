import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/profile-form";
import { Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { must, portalDb } from "@/lib/portal";

export const metadata: Metadata = { title: "Profile details" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireMember();
  const row = await must((await portalDb()).from("client_profiles").select("*").limit(1).maybeSingle());
  const saved = Object.fromEntries(Object.entries(row!).map(([k, v]) => [k, String(v ?? "")]));
  return (
    <>
      <Top small={<><Link href="/member/membership">Membership</Link> / Profile details</>} title="Your details." />
      {(await searchParams).saved && <p className="st on" role="status" style={{ marginBottom: 18 }}>Saved</p>}
      <div style={{ maxWidth: 820 }}>
        <ProfileForm saved={{ ...saved, health_consent: "" }} />
        <p className="note2">To change your name, email or phone, ask LMF. They are tied to your login.</p>
      </div>
    </>
  );
}
