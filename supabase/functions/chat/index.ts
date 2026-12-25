import { handle } from "./handler.ts";

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };

const named = (name: string): Record<string, string> => JSON.parse(Deno.env.get(name) ?? "{}");
const secrets = named("SUPABASE_SECRET_KEYS");
const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const env = {
  url: Deno.env.get("SUPABASE_URL")!,
  publishableKey: named("SUPABASE_PUBLISHABLE_KEYS").default ?? Deno.env.get("SUPABASE_ANON_KEY")!,
  secretKeys: [secrets.default, ...Object.values(secrets), legacy].filter((k): k is string => Boolean(k)),
  aiKey: Deno.env.get("GROQ_API_KEY"),
  aiModel: Deno.env.get("GROQ_MODEL"),
};

Deno.serve((req) => handle(req, env));
