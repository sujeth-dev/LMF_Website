import { defineConfig, devices } from "@playwright/test";

// Default: the full site as a preview shows it.
// VERCEL_ENV=production: the same code built as production, in both site modes.
const production = process.env.VERCEL_ENV === "production";
// CHAT_AI_KEY: the launch question set, with the real AI.
const chat = Boolean(process.env.CHAT_AI_KEY);
// Separate ports, so both runs can go at the same time from two checkouts.
const [port, backend] = production ? [3200, 54400] : [3100, 54399];
const site = `http://localhost:${port}`;
const health = `http://127.0.0.1:${backend}/health`;
const env = {
  SUPABASE_URL: `http://127.0.0.1:${backend}`,
  SUPABASE_PUBLISHABLE_KEY: "test-only",
  SUPABASE_SECRET_KEY: "test-secret",
  VERCEL_ENV: production ? "production" : "preview",
  SITE_MODE: "full",
  SITE_URL: "https://lmf.example",
  PHONE_LOGIN: "on",
};

export default defineConfig({
  testDir: chat ? "tests/chat" : "tests/e2e",
  testMatch: chat ? "questions.spec.ts" : production ? "production.spec.ts" : /(site|portal|roles|chat|razorpay)\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: site },
  webServer: [
    { name: "backend", command: "bash tests/db/run.sh --serve", url: health, env: { BACKEND_PORT: String(backend) }, gracefulShutdown: { signal: "SIGTERM", timeout: 3000 } },
    { name: "site", command: `until curl -sf ${health} >/dev/null; do sleep 0.2; done; npx next build && npx next start -p ${port}`, url: site, env, timeout: 120_000 },
    ...(production
      ? [{ name: "landing", command: `until curl -sf ${site} >/dev/null; do sleep 0.5; done; npx next start -p 3201`, url: "http://localhost:3201", env: { ...env, SITE_MODE: "" }, timeout: 120_000 }]
      : chat ? [] : [{
          name: "razorpay", command: `until curl -sf ${site} >/dev/null; do sleep 0.5; done; npx next start -p 3101`, url: "http://localhost:3101", timeout: 120_000,
          env: { ...env, PHONE_LOGIN: "", RAZORPAY_KEY_ID: "rzp_test_key", RAZORPAY_KEY_SECRET: "rzp-secret", RAZORPAY_WEBHOOK_SECRET: "hook-secret", RAZORPAY_API_URL: `http://127.0.0.1:${backend}/rzp` },
        }]),
  ],
});
