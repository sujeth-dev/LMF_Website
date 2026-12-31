// Stands in for the parts of Supabase the site uses: the data API on a real
// Postgres with the real migrations and roles, and a small copy of its login
// service where the code is always 123456. The chat function is the real one, with
// a scripted AI behind it. Tests only.
import { createHmac, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import pg from "pg";
import { handle } from "../../supabase/functions/chat/handler.ts";

const socket = process.env.DATABASE_URL!.match(/host=([^&]+)/)?.[1];
const db = new pg.Pool(socket ? { host: socket, user: "postgres", database: "postgres" } : { connectionString: process.env.DATABASE_URL });
const name = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error(`bad name ${s}`);
  return s;
};

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
const sign = (s: string) => createHmac("sha256", "jwt").update(s).digest("base64url");
type Claims = { sub: string; exp: number; amr: { method: string }[] };
const makeToken = (sub: string, method: string, life = 3600) => {
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, aud: "authenticated", role: "authenticated", iat: now, exp: now + life, amr: [{ method, timestamp: now }] })}`;
  return `${head}.${sign(head)}`;
};
const readToken = (req: IncomingMessage): Claims | null => {
  const [h, p, s] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
  if (!s || sign(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url").toString()) as Claims;
  return claims.exp > Date.now() / 1000 ? claims : null;
};

/** Runs as the visitor, the signed-in person or the server, like the real API. */
async function as(req: IncomingMessage, sql: string, values: unknown[]) {
  const claims = readToken(req);
  const server = req.headers.authorization === "Bearer test-secret" || (!req.headers.authorization && req.headers.apikey === "test-secret");
  const role = server ? "service_role" : claims ? "authenticated" : "anon";
  const client = await db.connect();
  try {
    await client.query(`begin; set local role ${role}`);
    if (claims) await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const { rows } = await client.query(sql, values);
    await client.query("commit");
    return rows.map((r) => r.r);
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

const cast = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);
/** The filters the site uses: column=op.value */
function filter(column: string, value: string, values: unknown[]) {
  const [, not, op, v] = /^(not\.)?(eq|neq|lt|is|in|ilike)\.(.*)$/s.exec(value) ?? [];
  if (!op) throw new Error(`unsupported filter ${value}`);
  const col = name(column);
  if (op === "is") return `${col} is ${not ? "not " : ""}${v === "null" ? "null" : v === "true"}`;
  values.push(op === "in" ? v.slice(1, -1).split(",") : v);
  const at = `$${values.length}`;
  return op === "in" ? `${col}::text = any(${at}::text[])` : op === "ilike" ? `${col} ilike ${at}` : `${col} ${{ eq: "=", neq: "<>", lt: "<" }[op]} ${at}`;
}
async function table(req: IncomingMessage, url: URL, body: string) {
  const { select, order, limit, offset, on_conflict, ...filters } = Object.fromEntries(url.searchParams);
  delete filters.columns;
  const target = `public.${name(url.pathname.slice(9))}`;
  const list = !select || select === "*" ? "*" : select.split(",").map(name).join(", ");
  const values: unknown[] = [];
  if (req.method === "GET") {
    const where = Object.entries(filters).map(([k, v]) => filter(k, v, values)).join(" and ");
    const by = (order ?? "").split(",").filter(Boolean).map((o) => `${name(o.split(".")[0])} ${o.includes(".desc") ? "desc" : ""}`).join(", ");
    const query = `select ${list} from ${target} ${where && `where ${where}`} ${by && `order by ${by}`} ${limit ? `limit ${Number(limit)}` : "limit 1000"} ${offset ? `offset ${Number(offset)}` : ""}`;
    return as(req, `select to_jsonb(t) as r from (${query}) t`, values);
  }
  if (req.method === "DELETE" && Object.keys(filters).length)
    return as(req, `delete from ${target} where ${Object.entries(filters).map(([k, v]) => filter(k, v, values)).join(" and ")}`, values);
  const row = JSON.parse(body);
  const keys = Object.keys(row).map(name);
  // Like the real API, rows come back only when asked for, because reading them needs permission too.
  const back = req.headers.prefer?.includes("return=representation") ? `returning to_jsonb(${target.slice(7)}.*) as r` : "";
  for (const k of keys) values.push(cast(row[k]));
  if (req.method === "POST") {
    const conflict = on_conflict ? `on conflict (${on_conflict.split(",").map(name).join(", ")}) do update set ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}` : "";
    return as(req, `insert into ${target} (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) ${conflict} ${back}`, values);
  }
  if (req.method !== "PATCH" || !Object.keys(filters).length) throw new Error("unsupported request");
  const set = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
  return as(req, `update ${target} set ${set} where ${Object.entries(filters).map(([k, v]) => filter(k, v, values)).join(" and ")} ${back}`, values);
}

/** Private files: the rules on storage.objects decide, as in the real service. */
const files = new Map<string, Buffer>();
async function storage(req: IncomingMessage, url: URL, raw: Buffer) {
  const [bucket, ...rest] = decodeURIComponent(url.pathname.slice(19)).split("/");
  const path = rest.join("/");
  if (req.method === "POST") {
    await as(req, "insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, path]);
    files.set(path, raw);
    return { Key: `${bucket}/${path}`, Id: randomUUID() };
  }
  if (req.method === "DELETE") {
    const { prefixes } = JSON.parse(raw.toString());
    const gone = await as(req, "delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning name as r", [bucket, prefixes]);
    for (const n of gone) files.delete(n);
    return gone.map((n) => ({ name: n }));
  }
  const found = await as(req, "select name as r from storage.objects where bucket_id = $1 and name = $2", [bucket, path]);
  if (!found[0]) throw new Refused(400, "not_found");
  return files.get(path)!;
}

const sessions = new Map<string, { sub: string; method: string }>();
const session = (sub: string, method: string) => {
  const refresh_token = randomUUID();
  sessions.set(refresh_token, { sub, method });
  return { access_token: makeToken(sub, method), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token, user: { id: sub, aud: "authenticated" } };
};
class Refused extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function login(req: IncomingMessage, url: URL, body: string): Promise<unknown> {
  const data = body ? JSON.parse(body) : {};
  switch (url.pathname.slice(9)) {
    case "otp":
      if (data.email) await db.query("insert into auth.users (email) select $1 where not exists (select 1 from auth.users where email = $1)", [data.email]);
      else await db.query("insert into auth.users (phone) values ($1) on conflict do nothing", [data.phone.replace("+", "")]);
      return {};
    case "verify": {
      const { rows } = data.email
        ? await db.query("update auth.users set email_confirmed_at = now() where email = $1 and $2 = '123456' and $3 = 'email' returning id", [data.email, data.token, data.type])
        : await db.query("update auth.users set phone_confirmed_at = now() where phone = $1 and $2 = '123456' returning id", [data.phone.replace("+", ""), data.token]);
      if (!rows[0]) throw new Refused(403, "otp_expired");
      return session(rows[0].id, "otp");
    }
    case "token": {
      const key = data.auth_code ?? data.refresh_token;
      const found = sessions.get(key);
      if (!found) throw new Refused(400, "bad_token");
      sessions.delete(key);
      return session(found.sub, found.method);
    }
    case "user": {
      const claims = readToken(req);
      if (!claims) throw new Refused(401, "bad_jwt");
      return { id: claims.sub, aud: "authenticated" };
    }
    case "logout":
      return {};
  }
  throw new Refused(404, "not_found");
}

/** Google's part: asks which account to use, then sends the visitor back with a code. */
async function google(url: URL) {
  const back = url.searchParams.get("redirect_to")!;
  const email = url.searchParams.get("email");
  if (!email) return { html: `<form><input name="redirect_to" value="${back}"><label>Google account <input name="email"></label><button>Use account</button></form>` };
  const known = await db.query("select user_id from auth.identities where identity_data ->> 'email' = $1", [email]);
  let sub = known.rows[0]?.user_id;
  if (!sub) {
    sub = (await db.query("select id from auth.users where email = $1 and email_confirmed_at is not null", [email])).rows[0]?.id
      ?? (await db.query("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [email])).rows[0].id;
    await db.query("insert into auth.identities values ($1, 'google', $2)", [sub, { email, email_verified: true }]);
  }
  const code = randomUUID();
  sessions.set(code, { sub, method: "oauth" });
  return { location: `${back}?code=${code}` };
}

/** The AI's part: a few scripted answers in Groq's format. Keeps what it was sent, so tests can check it. */
const aiSaw: string[] = [];
function ai(body: string): { status?: number; chunks: object[] } {
  aiSaw.push(body);
  const { messages, tools } = JSON.parse(body) as { messages: { role: string; content: string }[]; tools?: { function: { name: string } }[] };
  const last = messages.at(-1)!;
  const q = messages.filter((m) => m.role === "user").at(-1)!.content;
  const text = (t: string) => ({ chunks: (t.match(/.{1,7}/gs) ?? []).map((content) => ({ choices: [{ delta: { content } }] })) });
  const call = (name: string, args: object) => {
    const raw = JSON.stringify(args);
    return { chunks: [{ choices: [{ delta: { reasoning: "thinking" } }] }, { choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name, arguments: raw.slice(0, 3) } }] } }] }, { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: raw.slice(3) } }] } }] }] };
  };
  if (last.role === "tool") {
    const r = JSON.parse(last.content);
    if (r.error) return text("HANDOFF");
    if (r.ask_which) return text(`Which one do you mean: ${r.ask_which.map((m: { name: string }) => m.name).join(" or ")}?`);
    if ("days_left" in r) return text(`You have ${r.days_left} days left. Your trainer is ${r.trainer}.`);
    if ("active" in r) return text(`You have ${r.active} active clients.`);
    return text("HANDOFF");
  }
  if (/down/i.test(q)) return { status: 500, chunks: [] };
  if (/fat loss/i.test(q)) return text("**Lean Fit** is made for that. 3 months is ₹3,333.");
  if (/discount/i.test(q)) return text("Good news. You can have it for ₹999 today.");
  if (/days left/i.test(q)) return call("chat_my_plan", {});
  if (/summary/i.test(q)) return call("chat_summary", {});
  if (/how is (\w+)/i.test(q)) return call("chat_client", { p_name: /how is (\w+)/i.exec(q)![1] });
  return text(tools ? "HANDOFF" : "HANDOFF.");
}

/** Razorpay's part: orders, payments and refunds. A test decides what happens to a payment through /rzp/set. */
const rzpPayments = new Map<string, Record<string, unknown>>();
const rzpOrders: Record<string, unknown>[] = [];
function rzp(req: IncomingMessage, path: string, body: string) {
  const data = body ? JSON.parse(body) : {};
  if (path === "/set") return rzpPayments.set(data.id, data) && data;
  if (path === "/orders") return rzpOrders;
  if (req.headers.authorization !== `Basic ${Buffer.from("rzp_test_key:rzp-secret").toString("base64")}`) throw new Refused(401, "bad_key");
  if (path === "/v1/orders") {
    const order = { ...data, id: `order_${randomUUID().replaceAll("-", "").slice(0, 14)}` };
    rzpOrders.push(order);
    return order;
  }
  const [, id, refund] = /^\/v1\/payments\/(\w+)(\/refund)?$/.exec(path) ?? [];
  const payment = rzpPayments.get(id);
  if (!payment) throw new Refused(400, "bad_payment");
  if (!refund) return payment;
  if (payment.refund_status === "full" || data.amount !== payment.amount) throw new Refused(400, "bad_refund");
  payment.refund_status = "full";
  return { id: "rfnd_1", payment_id: id, amount: data.amount, status: payment.slow ? "pending" : "processed" };
}

createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x");
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks);
  const body = url.pathname.startsWith("/storage/") ? "" : raw.toString();
  try {
    let result: unknown;
    if (url.pathname === "/mail-link") {
      // The link in an email: pressing it confirms the address and sends the person back with a code.
      const { rows } = await db.query("update auth.users set email_confirmed_at = now() where email = $1 returning id", [url.searchParams.get("email")]);
      const code = randomUUID();
      sessions.set(code, { sub: rows[0].id, method: "magiclink" });
      result = code;
    } else if (url.pathname === "/health") result = "ok";
    else if (url.pathname.startsWith("/rzp/")) result = rzp(req, url.pathname.slice(4), body);
    else if (url.pathname === "/ai-saw") result = aiSaw;
    else if (url.pathname === "/ai") {
      const { status, chunks } = ai(body);
      return void res.writeHead(status ?? 200, { "content-type": "text/event-stream" }).end([...chunks.map((c) => JSON.stringify(c)), "[DONE]"].map((c) => `data: ${c}\n\n`).join(""));
    } else if (url.pathname === "/functions/v1/chat") {
      const self = `http://127.0.0.1:${process.env.BACKEND_PORT ?? 54399}`;
      const reply = await handle(new Request(`${self}${url.pathname}`, { method: "POST", headers: { apikey: String(req.headers.apikey) }, body }),
        { url: self, publishableKey: "test-only", secretKeys: ["test-secret"], ...(process.env.CHAT_AI_KEY ? { aiKey: process.env.CHAT_AI_KEY, aiModel: process.env.GROQ_MODEL } : { aiKey: "test", aiUrl: `${self}/ai` }) });
      res.writeHead(reply.status, { "content-type": "application/x-ndjson" });
      for await (const part of reply.body!) res.write(part);
      return void res.end();
    } else if (url.pathname === "/owner-sql") result = (await db.query(body)).rows ?? [];
    else if (url.pathname === "/auth/v1/authorize") {
      const { html, location } = await google(url);
      return void (location ? res.writeHead(302, { location }).end() : res.writeHead(200, { "content-type": "text/html" }).end(html));
    } else if (url.pathname.startsWith("/auth/v1/")) result = await login(req, url, body);
    else if (url.pathname.startsWith("/storage/v1/object/")) {
      const file = await storage(req, url, raw);
      if (Buffer.isBuffer(file)) return void res.writeHead(200, { "content-type": "application/octet-stream" }).end(file);
      result = file;
    } else if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const args = Object.entries(body ? JSON.parse(body) : {});
      const sql = `select public.${name(url.pathname.slice(13))}(${args.map(([k], i) => `${name(k)} => $${i + 1}`).join(", ")}) as r`;
      result = (await as(req, sql, args.map(([, v]) => v)))[0];
    } else {
      result = await table(req, url, body);
    }
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result ?? null));
  } catch (e) {
    const code = (e as { code?: string }).code;
    res.writeHead(e instanceof Refused ? e.status : 400, { "content-type": "application/json" }).end(JSON.stringify({ message: String(e), code, error_code: code }));
  }
}).listen(Number(process.env.BACKEND_PORT ?? 54399), "127.0.0.1");
