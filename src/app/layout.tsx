import type { Metadata, Viewport } from "next";
import "@/styles/tokens.css";

// Pages are rebuilt in the background at most once a minute, so edits to
// prices, timings and FAQs appear without a deployment. Database reads are not
// cached separately: two caches would double the wait.
export const revalidate = 60;

export const metadata: Metadata = {
  title: { default: "LMF · Leon Maestro de Fitness", template: "%s · LMF" },
  description: "LMF, Leon Maestro de Fitness, is a strength gym in Bengaluru with online coaching anywhere.",
  robots: { index: false, follow: false },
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
