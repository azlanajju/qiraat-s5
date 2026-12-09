// Counts a visit to a public page. Called once per page load by <PageVisitTracker />.
// A random, anonymous visitor id (cookie "qv") separates unique visitors from repeat views.
// No IP address or personal data is stored.
import { ensurePageVisitsTable, getPool } from "@/lib/db";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";

const TRACKED_PAGES = ["home", "register"] as const;
const VISITOR_COOKIE = "qv";
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|curl|wget|python|axios|node-fetch/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let tableReady: Promise<void> | null = null;

/** Today's date in India (YYYY-MM-DD), so "today" matches the competition's time zone. */
function istDate(d = new Date()): string {
  return new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ ok: true });
  try {
    const body = await request.json().catch(() => ({}));
    const page = typeof body?.page === "string" ? body.page : "";
    if (!(TRACKED_PAGES as readonly string[]).includes(page)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    if (BOT_UA.test(request.headers.get("user-agent") || "")) return response;

    let visitorId = request.cookies.get(VISITOR_COOKIE)?.value || "";
    if (!UUID_RE.test(visitorId)) {
      visitorId = randomUUID();
      response.cookies.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.headers.get("x-forwarded-proto") === "https",
        maxAge: 60 * 60 * 24 * 365,
        path: "/",
      });
    }

    tableReady ??= ensurePageVisitsTable().catch((e) => {
      tableReady = null;
      throw e;
    });
    await tableReady;
    await getPool().execute(`INSERT INTO page_visits (page, visitor_id, visit_date) VALUES (?, ?, ?)`, [page, visitorId, istDate()]);
  } catch (error) {
    console.error("Page visit tracking failed:", (error as Error).message);
  }
  return response;
}
