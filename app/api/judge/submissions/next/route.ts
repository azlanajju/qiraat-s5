// The next video this judge still has to score, in registration ID order after the current one.
// After the last student it starts again from the beginning, so skipped ones come back.
import { getPool } from "@/lib/db";
import { JUDGEABLE, judgeProgress } from "@/lib/judge-scores";
import { SESSION_ID_HEADER, SESSION_ROLE_HEADER } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

export async function GET(request: NextRequest) {
  // Always the logged-in judge (headers set by proxy.ts).
  if (request.headers.get(SESSION_ROLE_HEADER) !== "judge") return fail(403, "Judge login required");
  const judgeId = Number(request.headers.get(SESSION_ID_HEADER));
  const current = Number(request.nextUrl.searchParams.get("after")) || 0;
  try {
    const pool = getPool();
    const [[judge]] = (await pool.execute(`SELECT score_type, sequence_from, sequence_to FROM judges WHERE id = ? AND is_active = TRUE`, [judgeId])) as any[];
    if (!judge) return fail(404, "Judge not found");
    const [[now]] = (await pool.execute(`SELECT student_id FROM video_submissions WHERE id = ?`, [current])) as any[];
    const studentId = now?.student_id ?? 0;

    const { given, needed } = judgeProgress(judge.score_type);
    const hasRange = judge.sequence_from !== null && judge.sequence_to !== null;
    const todo = `FROM video_submissions vs INNER JOIN students s ON s.id = vs.student_id
      WHERE ${JUDGEABLE} AND vs.id <> ? ${hasRange ? "AND s.id >= ? AND s.id <= ?" : ""} AND ${given} < ${needed}`;
    const params = [current, ...(hasRange ? [judge.sequence_from, judge.sequence_to] : []), judgeId];

    const [[count]] = (await pool.execute(`SELECT COUNT(*) AS n ${todo}`, params)) as any[];
    const [[next]] = (await pool.execute(
      `SELECT vs.id, vs.student_id ${todo} ORDER BY (s.id > ? OR (s.id = ? AND vs.id > ?)) DESC, s.id, vs.id LIMIT 1`,
      [...params, studentId, studentId, current]
    )) as any[];
    return NextResponse.json({ success: true, next: next ?? null, remaining: Number(count.n) });
  } catch (error) {
    console.error("Next video error:", error);
    return fail(500, "Could not find the next student");
  }
}
