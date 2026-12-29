import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "nx_session";

function secretKey() {
  return new TextEncoder().encode(
    process.env.AUTH_SECRET || "insecure-dev-secret-change-me",
  );
}

// Routes that never require a session.
// `/.well-known` is public so OAuth-discovery probes from MCP clients (e.g.
// Claude connectors) get a clean 404 instead of a 307 redirect to /login —
// a redirect makes the client think an OAuth sign-in flow exists and fail DCR.
const PUBLIC_PATHS = ["/login", "/api/mcp", "/api/health", "/api/webhooks", "/api/cron", "/api/unsubscribe", "/unsubscribe", "/landing", "/.well-known", "/api/booking", "/api/subscribers", "/api/page-visits", "/booking", "/subscribe"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow public paths and Next internals/static.
  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (token) {
    try {
      await jwtVerify(token, secretKey());
      return NextResponse.next();
    } catch {
      // fall through to redirect
    }
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  // Protect everything except static assets and the files above (handled inside).
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
