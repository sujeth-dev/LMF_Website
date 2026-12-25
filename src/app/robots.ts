import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/env";

// Crawling is allowed everywhere so that search engines see the noindex headers (proxy.ts).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, ...(isIndexable() && { sitemap: `${siteUrl()}/sitemap.xml` }) };
}
