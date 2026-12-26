import { getPool } from "@/lib/db";

let keyReady: Promise<void> | null = null;

/**
 * Older databases allow one score per judge and video, which stops a judge from giving both Score A and Score B.
 * This changes the rule to one score per judge, video and score type. Existing scores are kept. Runs once per process.
 */
export function ensureScorePerType(): Promise<void> {
  keyReady ??= (async () => {
    const pool = getPool();
    const [rows] = (await pool.query(
      `SELECT INDEX_NAME AS name, SUM(COLUMN_NAME = 'score_type') AS has_type FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'judge_scores' AND INDEX_NAME IN ('unique_judge_submission', 'unique_judge_submission_type')
       GROUP BY INDEX_NAME`
    )) as any[];
    if (rows.some((r: any) => Number(r.has_type))) return;
    const drop = rows.length ? "DROP INDEX unique_judge_submission, " : "";
    await pool.query(`ALTER TABLE judge_scores ${drop}ADD UNIQUE KEY unique_judge_submission_type (submission_id, judge_id, score_type)`);
  })().catch((e) => {
    keyReady = null;
    throw e;
  });
  return keyReady;
}
