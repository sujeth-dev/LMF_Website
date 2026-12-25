import { typeOf } from "@/lib/file-kind";
import { bucket } from "@/lib/files";
import { sessionClient } from "@/lib/supabase";

/** Private files. The database decides whether this person may read them. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  const type = typeOf(path);
  const db = await sessionClient();
  const { data } = db && type && /^[0-9a-f-]{36}\/(plans|check-ins)\/[0-9a-f-]{36}\.[a-z]+$/.test(path) ? await db.storage.from(bucket).download(path) : { data: null };
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, { headers: { "content-type": type!, "cache-control": "private, no-store", "content-disposition": "inline" } });
}
