import { getPool } from "@/lib/db";
import { byType } from "@/lib/scores";
import { SESSION_ID_HEADER, SESSION_ROLE_HEADER } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

// GET: Scores for a submission. Admins get every judge's; a judge gets only their own, so marking stays independent.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const submissionId = resolvedParams.id;

    if (!submissionId) {
      return NextResponse.json({ success: false, error: "submissionId is required" }, { status: 400 });
    }

    // Who is asking comes from proxy.ts, never from the browser. Anyone who is not an admin is limited to their own scores.
    const ownOnly = request.headers.get(SESSION_ROLE_HEADER) !== "admin";
    const judgeId = Number(request.headers.get(SESSION_ID_HEADER)) || 0;

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Fetch all scores for this submission
      const [scores] = (await connection.execute(
        `SELECT 
          js.id,
          js.submission_id,
          js.judge_id,
          js.judge_name,
          js.score_type,
          js.score,
          js.description,
          js.created_at,
          js.updated_at,
          j.username as judge_username,
          j.full_name as judge_full_name
        FROM judge_scores js
        LEFT JOIN judges j ON js.judge_id = j.id
        WHERE js.submission_id = ? ${ownOnly ? "AND js.judge_id = ?" : ""}
        ORDER BY js.score_type, js.created_at DESC`,
        ownOnly ? [parseInt(submissionId), judgeId] : [parseInt(submissionId)]
      )) as any[];

      return NextResponse.json({
        success: true,
        scores: byType((t) => scores.filter((s: any) => s.score_type === t)),
      });
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Error fetching scores:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch scores", details: error.message }, { status: 500 });
  }
}

