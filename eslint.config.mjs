import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/", "node_modules/", "next-env.d.ts", "test-results/", "playwright-report/"] },
  ...next,
  ...typescript,
  // Brand images are already optimised files (docs/BRAND_GUIDELINES.md).
  { rules: { "@next/next/no-img-element": "off" } },
];

export default config;
