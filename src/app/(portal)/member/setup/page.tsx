import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { hasProfile, requireRole } from "@/lib/auth";
import { logOut } from "@/lib/auth-actions";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function Setup() {
  const viewer = await requireRole("client");
  if (await hasProfile()) redirect("/member");
  return (
    <main className="setup">
      <img src="/brand/logos/lmf-symbol-red.svg" alt="LMF" width="40" height="40" />
      <h1 style={{ marginTop: 22 }}>Welcome, {viewer.name.split(" ")[0]}.</h1>
      <p style={{ marginTop: 14, color: "#C9CDD2" }}>Your trainer needs these answers to build your plan. It takes about two minutes, and your member pages open once it is done.</p>
      <ProfileForm />
      <form action={logOut} style={{ marginTop: 22 }}><button className="linkbtn">Log out</button></form>
    </main>
  );
}
