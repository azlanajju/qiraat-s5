import { getPool } from "@/lib/db";
import { JUDGEABLE, judgeProgress } from "@/lib/judge-scores";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;
    const filter = searchParams.get("filter") || "all"; // all, pending, partial, scored
    const judgeId = searchParams.get("judgeId");

    if (!judgeId) {
      return NextResponse.json({ success: false, error: "judgeId is required" }, { status: 400 });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Get judge information to check sequence range and score type
      const [judges] = (await connection.execute(`SELECT score_type, sequence_from, sequence_to FROM judges WHERE id = ?`, [parseInt(judgeId)])) as any[];

      if (judges.length === 0) {
        return NextResponse.json({ success: false, error: "Judge not found" }, { status: 404 });
      }

      const judge = judges[0];
      const sequenceFrom = judge.sequence_from;
      const sequenceTo = judge.sequence_to;

      // Build filter conditions based on filter type
      let filterCondition = "";
      let filterParams: any[] = [];

      // Add sequence range filter if judge has sequence restrictions
      if (sequenceFrom !== null && sequenceTo !== null) {
        filterCondition += ` AND s.id >= ? AND s.id <= ?`;
        filterParams.push(sequenceFrom, sequenceTo);
      }

      // "Scored" means every mark this judge is responsible for: one, or all of them if they have no score type.
      const { given, needed } = judgeProgress(judge.score_type);
      const wanted: Record<string, string> = { scored: `${given} >= ${needed}`, partial: `${given} BETWEEN 1 AND ${needed - 1}`, pending: `${given} = 0` };
      if (wanted[filter]) {
        filterCondition += ` AND ${wanted[filter]}`;
        filterParams.push(parseInt(judgeId));
      }
      // "all" filter needs no condition beyond the judge's range

      // Get total count with filter
      const [countResult] = (await connection.execute(
        `SELECT COUNT(*) as total 
         FROM video_submissions vs
         INNER JOIN students s ON vs.student_id = s.id
         WHERE ${JUDGEABLE}
         ${filterCondition}`,
        [...filterParams]
      )) as any[];

      const total = countResult[0]?.total || 0;
      const totalPages = Math.ceil(total / limit);

      // Get submissions with student info and filter, including score status
      // Note: For judge view, we send only the student ID, never the name or contact details, so marking is anonymous
      const [submissions] = (await connection.execute(
        `SELECT 
          vs.id,
          vs.student_id,
          vs.original_video_key,
          vs.original_video_url,
          vs.created_at,
          ${given} as marks_given
         FROM video_submissions vs
         INNER JOIN students s ON vs.student_id = s.id
         WHERE ${JUDGEABLE}
         ${filterCondition}
         ORDER BY s.id, vs.id
         LIMIT ? OFFSET ?`,
        [parseInt(judgeId), ...filterParams, limit, offset]
      )) as any[];

      // This judge's own scores for the videos on this page, never anyone else's.
      const myScores = new Map<number, Record<string, number>>();
      if (submissions.length > 0) {
        const [mine] = (await connection.query(`SELECT submission_id, score_type, score FROM judge_scores WHERE judge_id = ? AND submission_id IN (?)`, [parseInt(judgeId), submissions.map((s: any) => s.id)])) as any[];
        for (const m of mine) myScores.set(m.submission_id, { ...myScores.get(m.submission_id), [m.score_type]: Number(m.score) });
      }

      // Return judge info along with submissions
      return NextResponse.json({
        success: true,
        submissions: (submissions || []).map(({ marks_given, ...s }: any) => ({
          ...s,
          my_scores: myScores.get(s.id) ?? {},
          score_status: Number(marks_given) >= needed ? "scored" : Number(marks_given) > 0 ? "partial" : "pending",
        })),
        judgeInfo: {
          scoreType: judge.score_type,
          sequenceFrom: judge.sequence_from,
          sequenceTo: judge.sequence_to,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      });
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Error fetching submissions:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch submissions", details: error.message }, { status: 500 });
  }
}
