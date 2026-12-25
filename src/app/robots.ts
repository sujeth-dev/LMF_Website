import type { MetadataRoute } from "next";

// Crawling is allowed so that search engines see the noindex header (next.config.ts).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" } };
}
