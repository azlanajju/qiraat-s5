// Where visitors and registrations come from: by link tag (?src=ad_kl) and by "How did you hear about us?".
import { currentAdmin } from "@/lib/activity-log";
import { ensureSourceColumns, getPool } from "@/lib/db";
import { heardFromLabel, HEARD_FROM, srcLabel } from "@/lib/referral";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  if (!(await currentAdmin(request))) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  try {
    await ensureSourceColumns();
    const pool = getPool();
    // Unique visitors to the registration page per tag, and how many registered with that tag.
    const [visits] = (await pool.query(
      `SELECT src, COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS views, MIN(visit_date) AS since
       FROM page_visits WHERE page = 'register' AND src IS NOT NULL GROUP BY src`
    )) as any[];
    const [regs] = (await pool.query(`SELECT src, COUNT(*) AS n FROM students WHERE src IS NOT NULL GROUP BY src`)) as any[];
    const tags = [...new Set([...visits.map((v: any) => v.src), ...regs.map((r: any) => r.src)])] as string[];
    const bySrc = tags
      .map((src) => {
        const v = visits.find((x: any) => x.src === src);
        const registrations = Number(regs.find((x: any) => x.src === src)?.n || 0);
        const visitors = Number(v?.visitors || 0);
        return { src, label: srcLabel(src), visitors, views: Number(v?.views || 0), registrations, conversion: visitors ? Math.round((registrations / visitors) * 1000) / 10 : null };
      })
      .sort((a, b) => b.registrations - a.registrations || b.visitors - a.visitors);

    // Answers to "How did you hear about us?". Registrations from before the question was added count as "Not answered".
    const [heard] = (await pool.query(`SELECT heard_from AS v, COUNT(*) AS n FROM students GROUP BY heard_from`)) as any[];
    const count = (v: string | null) => Number(heard.find((h: any) => h.v === v)?.n || 0);
    const byHeardFrom = [...HEARD_FROM.map((o) => ({ value: o.value as string, label: o.label, count: count(o.value) })), { value: "none", label: heardFromLabel(null), count: count(null) }];

    return NextResponse.json({ success: true, bySrc, byHeardFrom, answered: byHeardFrom.filter((h) => h.value !== "none").reduce((a, h) => a + h.count, 0) });
  } catch (error) {
    console.error("Sources stats error:", error);
    return NextResponse.json({ success: false, error: "Failed to load sources" }, { status: 500 });
  }
}
