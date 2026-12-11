import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionTokenEdge } from "@/lib/auth-edge";

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/icon.svg"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/share/") ||
    (pathname.startsWith("/api/share/") && pathname !== "/api/share") ||
    pathname.startsWith("/drop/") ||
    (pathname.startsWith("/api/drop/") && pathname !== "/api/drop") ||
    pathname === "/api/webdav" ||
    pathname.startsWith("/api/webdav/")
  ) {
    return NextResponse.next();
  }

  const secret = process.env.STORIS_SESSION_SECRET?.trim() || "";
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value || "";
  const isValid = await verifySessionTokenEdge(token, secret);

  if (isValid) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
