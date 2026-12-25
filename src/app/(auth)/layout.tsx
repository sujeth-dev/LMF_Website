import "@/styles/v5/site.css";
import "@/styles/v5/app.css";
import "@/styles/site-additions.css";
import "@/styles/portal.css";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="login">
      <section className="lpanel">
        <Link className="back" href="/">← Back to website</Link>
        <svg className="edge" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 104H520Q548 104 556 88L590 24Q598 8 626 8H1200" fill="none" stroke="#E2241F" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          <path d="M0 92H508Q536 92 544 76L578 12" fill="none" stroke="#9AA1A9" strokeOpacity=".5" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <h2 style={{ position: "relative", fontSize: "clamp(40px,5vw,72px)", marginBottom: "clamp(40px,8vh,96px)" }}>Next rep.<br />Next level.</h2>
      </section>
      <section className="lform">{children}</section>
    </main>
  );
}
