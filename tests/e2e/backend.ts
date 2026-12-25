// Stands in for the parts of Supabase the site uses: the data API on a real
// Postgres with the real migrations and roles, and a small copy of its login
// service where the code is always 123456. Tests only.
import { createHmac, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import pg from "pg";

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
  const role = req.headers.authorization === "Bearer test-secret" ? "service_role" : claims ? "authenticated" : "anon";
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
      await db.query("insert into auth.users (phone) values ($1) on conflict do nothing", [data.phone.replace("+", "")]);
      return {};
    case "verify": {
      const { rows } = await db.query("update auth.users set phone_confirmed_at = now() where phone = $1 and $2 = '123456' returning id", [data.phone.replace("+", ""), data.token]);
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
    sub = (await db.query("insert into auth.users (email) values ($1) returning id", [email])).rows[0].id;
    await db.query("insert into auth.identities values ($1, 'google', $2)", [sub, { email, email_verified: true }]);
  }
  const code = randomUUID();
  sessions.set(code, { sub, method: "oauth" });
  return { location: `${back}?code=${code}` };
}

createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x");
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    let result: unknown;
    if (url.pathname === "/health") result = "ok";
    else if (url.pathname === "/owner-sql") result = (await db.query(body)).rows ?? [];
    else if (url.pathname === "/auth/v1/authorize") {
      const { html, location } = await google(url);
      return void (location ? res.writeHead(302, { location }).end() : res.writeHead(200, { "content-type": "text/html" }).end(html));
    } else if (url.pathname.startsWith("/auth/v1/")) result = await login(req, url, body);
    else if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const args = Object.entries(body ? JSON.parse(body) : {});
      const sql = `select public.${name(url.pathname.slice(13))}(${args.map(([k], i) => `${name(k)} => $${i + 1}`).join(", ")}) as r`;
      result = (await as(req, sql, args.map(([, v]) => v)))[0];
    } else {
      const { select, order, limit, ...filters } = Object.fromEntries(url.searchParams);
      const values = Object.values(filters).map((v) => {
        if (!v.startsWith("eq.")) throw new Error(`unsupported filter ${v}`);
        return v.slice(3);
      });
      const where = Object.keys(filters).map((k, i) => `${name(k)} = $${i + 1}`).join(" and ");
      const [by, direction] = (order ?? "").split(".");
      const query = `select ${select.split(",").map(name).join(", ")} from public.${name(url.pathname.slice(9))}
        ${where && `where ${where}`} ${by && `order by ${name(by)} ${direction === "desc" ? "desc" : ""}`} ${limit ? `limit ${Number(limit)}` : ""}`;
      result = await as(req, `select to_jsonb(t) as r from (${query}) t`, values);
    }
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result ?? null));
  } catch (e) {
    const code = (e as { code?: string }).code;
    res.writeHead(e instanceof Refused ? e.status : 400, { "content-type": "application/json" }).end(JSON.stringify({ message: String(e), code, error_code: code }));
  }
}).listen(Number(process.env.BACKEND_PORT ?? 54399), "127.0.0.1");
