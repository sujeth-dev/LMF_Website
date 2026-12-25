// Stands in for the parts of Supabase's data API the site uses, on a real
// Postgres with the real migration, as the visitor role. Tests only.
import { createServer } from "node:http";
import pg from "pg";

const socket = process.env.DATABASE_URL!.match(/host=([^&]+)/)?.[1];
const options = socket ? { host: socket, user: "postgres", database: "postgres" } : { connectionString: process.env.DATABASE_URL };
const visitor = new pg.Pool({ ...options, options: "-c role=anon" });
const owner = new pg.Pool(options);
const name = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error(`bad name ${s}`);
  return s;
};

createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x");
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    let result: unknown;
    if (url.pathname === "/health") result = "ok";
    else if (url.pathname === "/owner-sql") result = (await owner.query(body)).rows ?? [];
    else if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const args = Object.entries(JSON.parse(body));
      const sql = `select public.${name(url.pathname.slice(13))}(${args.map(([k], i) => `${name(k)} => $${i + 1}`).join(", ")}) as r`;
      result = (await visitor.query(sql, args.map(([, v]) => v))).rows[0].r;
    } else {
      const columns = url.searchParams.get("select")!.split(",").map(name).join(", ");
      const order = name(url.searchParams.get("order")!.split(".")[0]);
      const rows = await visitor.query(`select to_jsonb(t) as r from (select ${columns} from public.${name(url.pathname.slice(9))} order by ${order}) t`);
      result = rows.rows.map((r) => r.r);
    }
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result));
  } catch (e) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ message: String(e), code: (e as { code?: string }).code }));
  }
}).listen(Number(process.env.BACKEND_PORT ?? 54399), "127.0.0.1");
