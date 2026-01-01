import { NextRequest, NextResponse } from "next/server";

/**
 * Admin Dashboard Middleware
 *
 * Placeholder authentication middleware.
 * In development: allows all requests
 * In production: checks for admin session cookie
 *
 * Future: Swap to Azure AD / Entra ID validation
 */

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip auth check for static assets
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // In development, allow all access
  if (process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }

  // Check for admin session cookie
  const sessionToken = request.cookies.get("admin_session")?.value;
  const adminSecret = process.env.ADMIN_SECRET;

  if (!sessionToken || !adminSecret || sessionToken !== adminSecret) {
    // Redirect to login page (when implemented)
    // For now, return 401
    return new NextResponse("Unauthorized", { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all paths except static files
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};

