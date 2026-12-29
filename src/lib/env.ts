type Env = Record<string, string | undefined>;

export const isProduction = (env: Env = process.env) => env.VERCEL_ENV === "production";

/** Production stays on the landing page unless SITE_MODE=full is set there. */
export const siteMode = (env: Env = process.env): "coming-soon" | "full" => {
  if (env.SITE_MODE === "full" || env.SITE_MODE === "coming-soon") return env.SITE_MODE;
  return isProduction(env) ? "coming-soon" : "full";
};

/** Unconfirmed facts show on previews only, never in production. */
export const showPlaceholders = (env: Env = process.env) => !isProduction(env);

/** The public address, without a slash at the end. */
export const siteUrl = (env: Env = process.env) =>
  (env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

/** Search engines may list only the full site in production: never previews or the landing page. */
export const isIndexable = (env: Env = process.env) => isProduction(env) && siteMode(env) === "full";

/** Whether logging in can work here, so that no link leads to a closed door. */
export const loginOpen = (env: Env = process.env) => Boolean(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);

/** Codes by text message need an SMS company and Indian DLT approval, so they stay off until PHONE_LOGIN=on. */
export const phoneLoginOpen = (env: Env = process.env) => env.PHONE_LOGIN === "on";
