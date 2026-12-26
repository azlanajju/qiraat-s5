import { getPool } from "@/lib/db";
import { JUDGEABLE, judgeProgress } from "@/lib/judge-scores";
import { NextRequest, NextResponse } from "next/server";

// GET: Fetch statistics for a judge
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const judgeId = searchParams.get("judgeId");

    if (!judgeId) {
      return NextResponse.json({ success: false, error: "judgeId is required" }, { status: 400 });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      const [judges] = (await connection.execute(`SELECT score_type, sequence_from, sequence_to FROM judges WHERE id = ?`, [parseInt(judgeId)])) as any[];
      if (judges.length === 0) return NextResponse.json({ success: false, error: "Judge not found" }, { status: 404 });
      const judge = judges[0];

      // Videos in this judge's range, counted by how many of their own marks they have given.
      const { given, needed } = judgeProgress(judge.score_type);
      const hasRange = judge.sequence_from !== null && judge.sequence_to !== null;
      const [rows] = (await connection.execute(
        `SELECT marks, COUNT(*) AS n FROM (
           SELECT ${given} AS marks FROM video_submissions vs INNER JOIN students s ON s.id = vs.student_id
           WHERE ${JUDGEABLE} ${hasRange ? "AND vs.student_id >= ? AND vs.student_id <= ?" : ""}
         ) progress GROUP BY marks`,
        [parseInt(judgeId), ...(hasRange ? [judge.sequence_from, judge.sequence_to] : [])]
      )) as any[];
      const count = (match: (marks: number) => boolean) => rows.filter((r: any) => match(Number(r.marks))).reduce((n: number, r: any) => n + Number(r.n), 0);
      const total = count(() => true);
      const scored = count((m) => m >= needed);
      const partial = count((m) => m > 0 && m < needed);
      const pending = count((m) => m === 0);

      return NextResponse.json({
        success: true,
        statistics: {
          total,
          scored,
          partial,
          pending,
        },
      });
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Error fetching statistics:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch statistics", details: error.message }, { status: 500 });
  }
}
