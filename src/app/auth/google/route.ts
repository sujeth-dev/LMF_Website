import { NextResponse, type NextRequest } from "next/server";
import { sessionClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const db = await sessionClient();
  const { data } = db
    ? await db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: new URL("/auth/callback", request.nextUrl.origin).href, queryParams: { prompt: "select_account" } },
      })
    : { data: null };
  return NextResponse.redirect(data?.url ?? new URL("/login?error=closed", request.nextUrl.origin));
}
