import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { LoginHelp, LoginTop } from "@/components/login-top";
import { getViewer, homeFor } from "@/lib/auth";
import { phoneLoginOpen } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

const notices: Record<string, string> = {
  callback: "That login did not finish. Please try again. A link from an email works once, in the browser where you asked for it.",
  closed: "Login is not open yet. Please call us.",
  "no-access": "This account has no access right now. Please call us if that looks wrong.",
  "try-again": "Something went wrong on our side. Please try again.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const viewer = await getViewer();
  if (viewer) redirect(homeFor(viewer.role));
  const { error } = await searchParams;
  return (
    <div className="lbox">
      <LoginTop />
      <LoginForm notice={error ? notices[error] : undefined} phone={phoneLoginOpen()} />
      <p className="small">New to LMF? <Link href="/gym-training#book">Book a visit</Link> or <Link href="/online-coaching#plans">join online</Link>.</p>
      <LoginHelp />
    </div>
  );
}
