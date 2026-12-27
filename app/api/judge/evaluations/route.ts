import { getPool } from "@/lib/db";
import { JUDGEABLE } from "@/lib/judge-scores";
import { byType, isScoreType } from "@/lib/scores";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const judgeId = searchParams.get("judgeId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;

    if (!judgeId) {
      return NextResponse.json({ success: false, error: "judgeId is required" }, { status: 400 });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Get all unique submissions that this judge has scored with their scores
      // Note: For judge view, we send only the student ID, never the name or contact details, so marking is anonymous
      const [submissionsWithScores] = (await connection.execute(
        `SELECT 
          vs.id as submission_id,
          vs.student_id,
          vs.created_at as submitted_at,
          js.score_type,
          js.score,
          js.description,
          js.created_at as score_created_at
        FROM judge_scores js
        INNER JOIN video_submissions vs ON js.submission_id = vs.id
        INNER JOIN students s ON vs.student_id = s.id
        WHERE js.judge_id = ? AND ${JUDGEABLE}
        ORDER BY s.id, vs.id, js.created_at DESC`,
        [parseInt(judgeId)]
      )) as any[];

      // Group by submission_id and aggregate scores
      const submissionMap = new Map<number, any>();

      submissionsWithScores.forEach((row: any) => {
        if (!submissionMap.has(row.submission_id)) {
          submissionMap.set(row.submission_id, {
            submission_id: row.submission_id,
            student_id: row.student_id,
            submitted_at: row.submitted_at,
            scores: byType(() => null as number | null),
            created_at: row.score_created_at,
          });
        }

        const evaluation = submissionMap.get(row.submission_id)!;
        if (isScoreType(row.score_type)) evaluation.scores[row.score_type] = Number(row.score);

        // Update created_at to earliest score date
        if (new Date(row.score_created_at) < new Date(evaluation.created_at)) {
          evaluation.created_at = row.score_created_at;
        }
      });

      const allEvaluations = Array.from(submissionMap.values());

      // Get total count
      const total = allEvaluations.length;
      const totalPages = Math.ceil(total / limit);

      // Apply pagination
      const evaluations = allEvaluations.slice(offset, offset + limit);

      return NextResponse.json({
        success: true,
        evaluations,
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
    console.error("Error fetching evaluations:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch evaluations", details: error.message }, { status: 500 });
  }
}
