import "@/styles/v5/site.css";
import "@/styles/site-additions.css";
import { getBranches } from "@/lib/data";
import { sharedHours } from "@/lib/format";
import { Footer } from "./footer";
import { Header } from "./header";

export async function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <Header hours={sharedHours(await getBranches())} />
      <main id="content">{children}</main>
      <Footer />
    </>
  );
}
