type Env = Record<string, string | undefined>;

export const isProduction = (env: Env = process.env) => env.VERCEL_ENV === "production";

/** Production stays on the landing page unless SITE_MODE=full is set there. */
export const siteMode = (env: Env = process.env): "coming-soon" | "full" => {
  if (env.SITE_MODE === "full" || env.SITE_MODE === "coming-soon") return env.SITE_MODE;
  return isProduction(env) ? "coming-soon" : "full";
};

/** Unconfirmed facts show on previews only, never in production. */
export const showPlaceholders = (env: Env = process.env) => !isProduction(env);
