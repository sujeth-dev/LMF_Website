import type { Metadata } from "next";
import Link from "next/link";
import { LoginHelp, LoginTop } from "@/components/login-top";

export const metadata: Metadata = { title: "Plan not found" };

const reasons: Record<string, [string, string]> = {
  none: ["No plan found.", "This login does not match a paid order. Use the same Google email or mobile number you gave when you paid."],
  other_login: ["Try your other login.", "This plan already opens with a different login. If you used Google the first time, use Google again. If you used a phone code, use that number."],
  multiple: ["We need to check.", "More than one plan uses these details, so we did not guess which is yours. Try your other login, or call us and we will sort it out."],
};

export default async function LoginHelpPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const [title, text] = reasons[(await searchParams).reason ?? ""] ?? reasons.none;
  return (
    <div className="lbox">
      <LoginTop />
      <div><h1>{title}</h1><p style={{ marginTop: 12 }}>{text}</p></div>
      <Link className="pill red block" href="/login">Try another login</Link>
      <Link className="pill block" href="/online-coaching#plans">See online plans</Link>
      <LoginHelp />
    </div>
  );
}
