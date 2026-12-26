import { getPool } from "@/lib/db";
import { JUDGEABLE } from "@/lib/judge-scores";
import { byType, exactAverage, round2, SCORE_TYPES } from "@/lib/scores";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50"); // Default to top 50

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Ready videos of students who have not been rejected
      const [submissions] = (await connection.execute(
        `SELECT 
          vs.id as submission_id,
          vs.student_id,
          vs.created_at as submission_date,
          s.full_name,
          s.phone,
          s.city,
          s.state,
          s.date_of_birth
        FROM video_submissions vs
        JOIN students s ON vs.student_id = s.id
        WHERE ${JUDGEABLE}
        ORDER BY vs.created_at DESC`
      )) as any[];

      // The newest score of each type counts for a video.
      const [allScores] = (await connection.execute(`SELECT submission_id, score_type, score FROM judge_scores ORDER BY created_at DESC, id DESC`)) as any[];
      const newest = new Map<string, number>();
      for (const s of allScores) {
        const key = `${s.submission_id}-${s.score_type}`;
        if (!newest.has(key)) newest.set(key, Number(s.score));
      }

      // Ranked by the exact average; only the number shown is rounded. Equal averages: the earlier video is placed higher.
      const sortedEntries = submissions
        .map((submission: any) => {
          const scores = byType((t) => newest.get(`${submission.submission_id}-${t}`) ?? null);
          return { ...submission, scores, average: exactAverage(Object.values(scores)), complete: SCORE_TYPES.every((t) => scores[t] !== null) };
        })
        .filter((entry: any) => entry.average !== null)
        .sort((a: any, b: any) => b.average - a.average || new Date(a.submission_date).getTime() - new Date(b.submission_date).getTime());

      // Get top 50 entries
      const top50 = sortedEntries.slice(0, limit);

      // If we have exactly 50 entries, check if there are more with the same score as the 50th entry
      let rankedEntries = top50;
      if (sortedEntries.length >= limit && top50.length === limit) {
        const scoreAt50 = top50[limit - 1].average;
        // Include all entries that have the same score as the 50th entry
        const additionalEntries = sortedEntries.slice(limit).filter((entry: any) => entry.average === scoreAt50);
        rankedEntries = [...top50, ...additionalEntries];
      }

      // Assign ranks
      const finalEntries = rankedEntries.map(({ average, ...entry }: any, index: number) => ({
        ...entry,
        averageScore: round2(average),
        rank: index + 1,
      }));

      return NextResponse.json({
        success: true,
        leaderboard: finalEntries,
        total: finalEntries.length,
      });
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Leaderboard error:", error);
    return NextResponse.json({ error: "Failed to fetch leaderboard", details: error.message }, { status: 500 });
  }
}
