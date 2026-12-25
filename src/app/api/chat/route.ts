import { getViewer } from "@/lib/auth";
import { chatFacts } from "@/lib/chat-facts";
import { clientHash } from "@/lib/client-hash";
import { sessionClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const unavailable = () => Response.json({ error: "unavailable" }, { status: 503 });

/** Adds what the browser must not be trusted with, then passes the reply through as it is written. */
export async function POST(request: Request) {
  let body: { message?: unknown; session?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 500) return Response.json({ error: "bad request" }, { status: 400 });
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) return unavailable();

  try {
    const token = (await getViewer()) ? (await (await sessionClient())!.auth.getSession()).data.session?.access_token : undefined;
    const reply = await fetch(`${url}/functions/v1/chat`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ message, session: typeof body.session === "string" ? body.session : undefined, token, clientHash: await clientHash(), facts: await chatFacts() }),
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });
    if (!reply.ok || !reply.body) {
      console.error("chat function answered", reply.status);
      return unavailable();
    }
    return new Response(reply.body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform" } });
  } catch (e) {
    console.error("chat failed", e instanceof Error ? e.name : "unknown");
    return unavailable();
  }
}
