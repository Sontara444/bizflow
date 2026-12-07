import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/crm",
  "/sales",
  "/pos",
  "/website",
  "/subscriptions",
  "/products",
  "/inventory",
  "/purchase",
  "/manufacturing",
  "/helpdesk",
  "/invoices",
  "/accounting",
  "/employees",
];

/**
 * Next.js 16 Proxy performing optimistic session cookie checks for ERP routes.
 * Authoritative DB user verification still runs in Server Components and API routes.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const isProtectedRoute = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedRoute && !session) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" && session) {
    const dashboardUrl = new URL("/dashboard", request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/crm/:path*",
    "/sales/:path*",
    "/pos/:path*",
    "/website/:path*",
    "/subscriptions/:path*",
    "/products/:path*",
    "/inventory/:path*",
    "/purchase/:path*",
    "/manufacturing/:path*",
    "/helpdesk/:path*",
    "/invoices/:path*",
    "/accounting/:path*",
    "/employees/:path*",
    "/login",
  ],
};
