// Login gate for the admin, judge and video-viewing APIs (Next.js 16 "proxy", formerly middleware).
// Student registration and upload routes are not matched here and stay public.
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, JUDGE_COOKIE, SESSION_ID_HEADER, SESSION_ROLE_HEADER, readSessionToken, type SessionPayload } from "@/lib/session";

const PUBLIC_AUTH_ROUTES = new Set([
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
  "/api/admin/auth/verify",
  "/api/judge/auth/login",
  "/api/judge/auth/logout",
  "/api/judge/auth/verify",
]);

function deny(status: 401 | 403, error: string) {
  return NextResponse.json({ success: false, error }, { status });
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Never let the browser supply the identity headers itself.
  const headers = new Headers(request.headers);
  headers.delete(SESSION_ROLE_HEADER);
  headers.delete(SESSION_ID_HEADER);

  if (PUBLIC_AUTH_ROUTES.has(pathname)) {
    return NextResponse.next({ request: { headers } });
  }

  const admin = await readSessionToken(request.cookies.get(ADMIN_COOKIE)?.value, "admin");
  const judge = admin ? null : await readSessionToken(request.cookies.get(JUDGE_COOKIE)?.value, "judge");

  let session: SessionPayload | null = null;
  if (pathname.startsWith("/api/admin/")) {
    if (!admin) return deny(401, "Admin login required");
    session = admin;
  } else {
    // /api/judge/* and video viewing: judges, or admins reviewing.
    session = admin ?? judge;
    if (!session) return deny(401, "Login required");

    // A judge may only read or write their own data.
    if (session.role === "judge") {
      const judgeId = searchParams.get("judgeId");
      if (judgeId !== null && Number(judgeId) !== session.id) return deny(403, "Not allowed for this judge");
    }
  }

  headers.set(SESSION_ROLE_HEADER, session.role);
  headers.set(SESSION_ID_HEADER, String(session.id));
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/api/admin/:path*", "/api/judge/:path*", "/api/video/signed-url", "/api/video/hls-proxy", "/api/video/segment-proxy"],
};
