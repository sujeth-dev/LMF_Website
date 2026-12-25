import { NextResponse, type NextRequest } from "next/server";
import { siteMode } from "./lib/env";

/** While the site is "coming soon", only the landing page is reachable. */
export function proxy(request: NextRequest) {
  if (siteMode() === "full") return NextResponse.next();
  const url = request.nextUrl.clone();
  if (url.pathname === "/") {
    url.pathname = "/coming-soon";
    return NextResponse.rewrite(url);
  }
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url, 307);
}

export const config = { matcher: ["/((?!_next/|brand/|images/|robots.txt).*)"] };
