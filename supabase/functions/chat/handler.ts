// LMF chat. Only the website's server may call it: it sends the project's secret
// key, the public facts the site is showing, and the signed-in person's own token.
import { isHealth, numbersAreKnown, systemPrompt, toolArgs, toolsFor, type Role } from "./rules.ts";

export type ChatEnv = { url: string; publishableKey: string; secretKeys: string[]; aiKey?: string; aiModel?: string; aiUrl?: string };
type ButtonName = "plans" | "enquire" | "renew" | "whatsapp" | "call" | "login";
type Body = { message: string; session?: string; token?: string; clientHash: string; facts: string };
type Me = { id: string; role: Role; whatsapp: string | null };
type Message = { role: string; content: string | null; tool_calls?: Call[]; tool_call_id?: string };
type Call = { id: string; type: "function"; function: { name: string; arguments: string } };

const defaultModel = "openai/gpt-oss-120b";
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function same(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))));
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

/** Calls a database function as the given person, or as the server when there is no token. */
async function rpc<T>(env: ChatEnv, name: string, args: object, token?: string): Promise<T> {
  const key = token ? env.publishableKey : env.secretKeys[0];
  const bearer = token ?? (key.startsWith("eyJ") ? key : undefined);
  const res = await fetch(`${env.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json", ...(bearer && { authorization: `Bearer ${bearer}` }) },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${name} answered ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** One streamed call to the AI. Gives text as it arrives and returns any lookups it asked for. */
async function* ask(env: ChatEnv, messages: Message[], tools: object[]): AsyncGenerator<string, Call[]> {
  const res = await fetch(env.aiUrl ?? "https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${env.aiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: env.aiModel || defaultModel, messages, stream: true, temperature: 0.3, max_completion_tokens: 900, reasoning_effort: "low",
      ...(tools.length && { tools, tool_choice: "auto" }),
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok || !res.body) throw new Error(`AI answered ${res.status}`);
  const calls: Call[] = [];
  const decoder = new TextDecoder();
  const reader = res.body.getReader();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    rest += decoder.decode(value, { stream: !done });
    const lines = rest.split("\n");
    rest = done ? "" : lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
      const chunk = JSON.parse(line.slice(5));
      if (chunk.error) throw new Error("AI stopped with an error");
      const delta = chunk.choices?.[0]?.delta;
      for (const c of delta?.tool_calls ?? []) {
        const call = (calls[c.index ?? 0] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
        call.id ||= c.id ?? "";
        call.function.name ||= c.function?.name ?? "";
        call.function.arguments += c.function?.arguments ?? "";
      }
      if (delta?.content) yield delta.content;
    }
    if (done) return calls.filter(Boolean);
  }
}

const handoff: Record<Role, string> = {
  visitor: "I don't have a confirmed answer to that. The LMF team can help you directly.",
  client: "I don't have a confirmed answer to that. Your trainer or the LMF team can help you directly.",
  trainer: "I can't find that. Please check the client's page or ask the LMF admin.",
  admin: "I can't find that. Please check the matching page in the portal.",
};
const healthText: Record<Role, string> = {
  visitor: "Health and injury questions need a person, not me. Please talk to an LMF coach, and see a doctor before you start if you are unsure. If this is urgent, call 112 now.",
  client: "Health and injury questions need a person, not me. Please pause if something hurts, and talk to your trainer or a doctor. If this is urgent, call 112 now.",
  trainer: "I don't handle health details. You can read what the client shared on their page.",
  admin: "I don't handle health details. Please speak to the client or their trainer.",
};
const down = "The assistant is not available right now. The LMF team can still help you.";
const limitText: Record<string, string> = {
  session: "That's the limit for one chat. The LMF team would love to take it from here.",
  hour: "There have been a lot of messages from your network. Please try again in an hour, or contact the LMF team.",
  day: "You've reached today's limit for this chat. It opens again tomorrow.",
};

function buttons(role: Role, question: string, handedOff: boolean): ButtonName[] {
  if (role === "trainer" || role === "admin") return [];
  const has = (r: RegExp) => r.test(question);
  if (role === "client") {
    const renew = has(/renew|upgrade|extend|expire|days left|end(s|ing)?\b|longer/i) ? ["renew" as const] : [];
    return handedOff ? [...renew, "whatsapp", "call"] : renew;
  }
  if (has(/log ?in|sign ?in|my (plan|account|trainer|payment)|already (paid|a member)/i)) return handedOff ? ["login", "whatsapp", "call"] : ["login"];
  const plans = has(/price|cost|how much|fee|plan|package|program|join|start|pay|offer|month|lose|fat|muscle|₹/i) ? ["plans" as const] : [];
  return handedOff ? [...plans, "enquire", "whatsapp", "call"] : [...plans, "enquire"];
}

export async function handle(req: Request, env: ChatEnv): Promise<Response> {
  const key = req.headers.get("apikey") ?? "";
  const allowed = key && (await Promise.all(env.secretKeys.map((k) => same(k, key)))).some(Boolean);
  if (req.method !== "POST" || !allowed) return Response.json({ error: "not allowed" }, { status: 401 });

  let body: Body;
  try { body = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }
  const question = typeof body.message === "string" ? body.message.trim() : "";
  if (!question || question.length > 500 || typeof body.facts !== "string" || typeof body.clientHash !== "string") {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  // Who is asking comes from the database, never from the request.
  let me: Me | null = null;
  let start: { session: string; role: Role; limited?: string; history?: { role: string; content: string }[] };
  const hidden = isHealth(question);
  try {
    if (body.token) {
      me = await rpc<Me | null>(env, "chat_me", {}, body.token);
      if (!me) return Response.json({ error: "no account" }, { status: 403 });
    }
    start = await rpc(env, "chat_start", {
      p_session: uuid.test(body.session ?? "") ? body.session : null, p_user: me?.id ?? null, p_client_hash: body.clientHash, p_message: question, p_hidden: hidden,
    });
  } catch (e) {
    console.error("chat could not start:", e instanceof Error ? e.message : "unknown");
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  const { role } = start;

  const used: string[] = [];
  let sent = "";
  let handedOff = false;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(out) {
      const line = (value: object) => { try { out.enqueue(encoder.encode(`${JSON.stringify(value)}\n`)); } catch { /* the reader left */ } };
      const say = (text: string) => { sent += text; line({ text }); };
      const giveUp = (text: string) => { handedOff = true; say(sent ? ` ${text}` : text); };

      if (start.limited) giveUp(limitText[start.limited]);
      else if (hidden) giveUp(healthText[role]);
      else if (!env.aiKey) giveUp(down);
      else {
        try { await answer(say, giveUp); } catch (e) {
          console.error("chat answer failed:", e instanceof Error ? e.message : "unknown");
          giveUp(down);
        }
      }
      // Saved before the reply ends, because the function may stop right after it.
      if (!start.limited) {
        await rpc(env, "chat_finish", { p_session: start.session, p_content: sent, p_tools: used, p_handed_off: handedOff, p_hidden: hidden })
          .catch((e) => console.error("chat reply not saved:", e instanceof Error ? e.message : "unknown"));
      }
      line({ done: true, session: start.session, buttons: buttons(role, hidden ? "" : question, handedOff), ...(me?.whatsapp && { whatsapp: me.whatsapp }) });
      try { out.close(); } catch { /* the reader left */ }
    },
  });

  async function answer(say: (t: string) => void, giveUp: (t: string) => void) {
    const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
    let facts = `${body.facts}\n${today}`;
    const history = start.history ?? [];
    const messages: Message[] = [{ role: "system", content: systemPrompt(role, body.facts, today) }, ...history, { role: "user", content: question }];
    const asked = [...history.filter((h) => h.role === "user").map((h) => h.content), question].join("\n");

    // Sentences are released once checked. Returns false when the reply had to stop.
    let waiting = "";
    const release = (final: boolean) => {
      for (;;) {
        const end = /[.!?]\s+|\n/.exec(waiting);
        const cut = end ? end.index + end[0].length : final ? waiting.length : 0;
        if (!cut) return true;
        const part = waiting.slice(0, cut);
        waiting = waiting.slice(cut);
        if (/HANDOFF/i.test(part) || !numbersAreKnown(part, facts, asked)) return false;
        say(part.replaceAll("**", ""));
      }
    };

    for (let lookups = 0; ; ) {
      const reply = ask(env, messages, lookups < 2 ? toolsFor(role) : []);
      let step = await reply.next();
      while (!step.done) {
        waiting += step.value;
        if (!release(false)) return giveUp(handoff[role]);
        step = await reply.next();
      }
      const calls = step.value;
      if (!calls.length) {
        if (!release(true) || !sent.trim()) giveUp(handoff[role]);
        return;
      }
      waiting = "";
      messages.push({ role: "assistant", content: null, tool_calls: calls });
      for (const call of calls) {
        const args = lookups < 2 ? toolArgs(role, call.function.name, call.function.arguments) : null;
        let result = '{"error":"not available"}';
        if (args) {
          lookups++;
          used.push(call.function.name);
          result = JSON.stringify(await rpc(env, call.function.name, args, body.token));
          facts += `\n${result}`;
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: result });
      }
      if (messages.length > 20) return giveUp(handoff[role]);
    }
  }

  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
