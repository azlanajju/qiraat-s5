// Visitor counts for the landing and registration pages (admin login enforced by proxy.ts).
import { ensurePageVisitsTable, getPool } from "@/lib/db";
import { NextResponse } from "next/server";

function istDate(offsetDays = 0): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000 - offsetDays * 86400 * 1000).toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const pool = getPool();
    await ensurePageVisitsTable();
    const today = istDate();
    const weekStart = istDate(6);
    const monthStart = istDate(29);

    const [totals] = (await pool.execute(
      `SELECT page,
              COUNT(*) AS views,
              COUNT(DISTINCT visitor_id) AS visitors,
              SUM(visit_date = ?) AS views_today,
              COUNT(DISTINCT CASE WHEN visit_date = ? THEN visitor_id END) AS visitors_today,
              COUNT(DISTINCT CASE WHEN visit_date >= ? THEN visitor_id END) AS visitors_7d
       FROM page_visits GROUP BY page`,
      [today, today, weekStart]
    )) as any[];

    const [daily] = (await pool.execute(
      `SELECT DATE_FORMAT(visit_date, '%Y-%m-%d') AS date, page, COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS views
       FROM page_visits WHERE visit_date >= ?
       GROUP BY visit_date, page ORDER BY visit_date`,
      [monthStart]
    )) as any[];

    // Only registrations made since visit tracking started, so the percentage compares like with like.
    const [[reg]] = (await pool.execute(
      `SELECT COUNT(*) AS total FROM students WHERE created_at >= (SELECT COALESCE(MIN(created_at), NOW()) FROM page_visits)`
    )) as any[];

    const pick = (page: string) => {
      const r = totals.find((t: any) => t.page === page) || {};
      return {
        views: Number(r.views || 0),
        visitors: Number(r.visitors || 0),
        viewsToday: Number(r.views_today || 0),
        visitorsToday: Number(r.visitors_today || 0),
        visitors7d: Number(r.visitors_7d || 0),
      };
    };

    // One row per day for the last 30 days (zeros included), for the chart.
    const series = Array.from({ length: 30 }, (_, i) => {
      const date = istDate(29 - i);
      const row = (p: string) => daily.find((d: any) => d.date === date && d.page === p);
      return { date, home: Number(row("home")?.visitors || 0), register: Number(row("register")?.visitors || 0) };
    });

    const home = pick("home");
    const register = pick("register");
    const registrations = Number(reg?.total || 0);

    return NextResponse.json({
      success: true,
      home,
      register,
      registrations,
      conversion: register.visitors > 0 ? Math.round((registrations / register.visitors) * 1000) / 10 : null,
      series,
    });
  } catch (error: any) {
    console.error("Visitors stats error:", error);
    return NextResponse.json({ success: false, error: "Failed to load visitor counts" }, { status: 500 });
  }
}
