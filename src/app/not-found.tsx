import Link from "next/link";
import { PageHero } from "@/components/parts";
import { SiteShell } from "@/components/site-shell";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <PageHero crumb="Error 404" title={["Wrong", "rack"]} lead="We can't find that page.">
        <div className="ctas">
          <Link className="pill red" href="/">Back to home</Link>
          <Link className="pill" href="/contact">Contact us</Link>
        </div>
      </PageHero>
    </SiteShell>
  );
}
