import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isIndexable, siteMode } from "./lib/env";

const under = (path: string, roots: string[]) => roots.some((r) => path === r || path.startsWith(`${r}/`));

/** Only the public pages of the live site may be listed by search engines. */
const mayList = (path: string) => isIndexable() && !under(path, ["/member", "/trainer", "/admin", "/files", "/login", "/checkout", "/auth", "/api", "/coming-soon"]);

export async function proxy(request: NextRequest) {
  const response = await route(request);
  if (!mayList(request.nextUrl.pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

async function route(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl.clone();
  // While the site is "coming soon", only the landing page is reachable.
  if (siteMode() !== "full") {
    if (url.pathname === "/") {
      url.pathname = "/coming-soon";
      return NextResponse.rewrite(url);
    }
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url, 307);
  }

  const isPrivate = under(url.pathname, ["/member", "/trainer", "/admin", "/files"]);
  if (!isPrivate && !under(url.pathname, ["/login", "/checkout"])) return NextResponse.next();

  // Keeps the session fresh. The pages themselves check who may see what.
  let response = NextResponse.next({ request });
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  let signedIn = false;
  if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY && request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const db = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      cookieOptions: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    });
    signedIn = Boolean((await db.auth.getClaims()).data?.claims);
  }
  if (isPrivate && !signedIn) {
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url, 307);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/|brand/|images/|robots.txt).*)"] };
