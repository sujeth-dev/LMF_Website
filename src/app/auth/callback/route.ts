import { NextResponse, type NextRequest } from "next/server";
import { finishLogin } from "@/lib/auth";
import { sessionClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const db = await sessionClient();
  const failed = !code || !db || (await db.auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(failed ? "/login?error=callback" : await finishLogin(), request.nextUrl.origin));
}
