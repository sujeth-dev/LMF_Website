import "@/styles/v5/site.css";
import "@/styles/v5/app.css";
import "@/styles/site-additions.css";
import "@/styles/portal.css";

// Private pages are built for each request, never ahead of time or from a cache,
// even if the site is built before Supabase is configured.
export const dynamic = "force-dynamic";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
