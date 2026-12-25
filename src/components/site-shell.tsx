import "@/styles/v5/site.css";
import "@/styles/site-additions.css";
import { getBranches, getFacts } from "@/lib/data";
import { loginOpen } from "@/lib/env";
import { sharedHours } from "@/lib/format";
import { Chat } from "./chat";
import { Footer } from "./footer";
import { Header } from "./header";

export async function SiteShell({ children }: { children: React.ReactNode }) {
  const [branches, facts] = await Promise.all([getBranches(), getFacts()]);
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <Header hours={sharedHours(branches)} login={loginOpen()} />
      <main id="content">{children}</main>
      <Footer />
      <Chat role="visitor" phone={facts.phone} whatsapp={facts.whatsapp} />
    </>
  );
}
