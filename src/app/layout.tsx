import type { Metadata, Viewport } from "next";
import { isIndexable, siteUrl } from "@/lib/env";
import "@/styles/tokens.css";

// Pages are rebuilt in the background at most once a minute, so edits to
// prices, timings and FAQs appear without a deployment. Database reads are not
// cached separately: two caches would double the wait.
export const revalidate = 60;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "LMF · Strength gym in Bengaluru and online coaching", template: "%s · LMF" },
  description: "LMF, Leon Maestro de Fitness, is a strength gym in Bengaluru with online coaching anywhere.",
  // Proxy.ts sends the same as a header, and keeps private pages out for good.
  robots: isIndexable() ? undefined : { index: false, follow: false },
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "LMF · Leon Maestro de Fitness", locale: "en_IN", url: "./", images: [{ url: "/images/lmf-share.jpg", width: 1200, height: 630, alt: "LMF, Leon Maestro de Fitness. Forge your strength." }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/brand/logos/favicon-32.png", apple: "/brand/logos/app-icon-180.png" },
};

export const viewport: Viewport = { themeColor: "#0B0B0C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preload" href="/brand/fonts/Unbounded-var.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/brand/fonts/Barlow-Medium.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
