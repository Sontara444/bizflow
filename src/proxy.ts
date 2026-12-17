import { NextResponse, type NextRequest } from "next/server";
import { resolveLiveAppRedirect } from "@/config/live-app-redirects";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

/**
 * Next.js 16 Proxy allowing open guest browsing across all ERP workspaces,
 * redirecting signed-in users away from auth pages (`/login`, `/register`) to
 * `/dashboard`, and cleanly redirecting live `/apps/<slug>` URLs to their
 * shipped workspace routes.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const liveAppHref = resolveLiveAppRedirect(pathname);
  if (liveAppHref) {
    return NextResponse.redirect(new URL(liveAppHref, request.url));
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if ((pathname === "/login" || pathname === "/register") && session) {
    const dashboardUrl = new URL("/dashboard", request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/register", "/apps/:path*"],
};
