import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Vercel accepts at most 4.5 MB per request; files are limited to 4 MB.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  // Pricing and programs became one page.
  async redirects() {
    return [{ source: "/plans", destination: "/programs", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self' https://api.razorpay.com; object-src 'none'" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/brand/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:kind(brand/icons|brand/logos|brand/backgrounds|brand/textures|brand/patterns|images)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default config;
