import { getPool } from "@/lib/db";
import { SCORE_TYPES, typesFor, type ScoreType } from "@/lib/scores";

/** SQL for the videos judges may see: ready to watch, and the student (`s`) has not been rejected by an admin. */
export const JUDGEABLE = `vs.processing_status = 'completed' AND COALESCE(s.status, '') <> 'rejected'`;

let ready: Promise<void> | null = null;

/**
 * Brings older databases up to date: allows every score type in SCORE_TYPES, and one score per judge, video and type
 * (it used to be one per judge and video). Existing scores are kept. Runs once per process.
 */
export function ensureScoreTables(): Promise<void> {
  ready ??= (async () => {
    const pool = getPool();
    const [cols] = (await pool.query(
      `SELECT TABLE_NAME AS t, COLUMN_TYPE AS type FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('judges', 'judge_scores') AND COLUMN_NAME = 'score_type'`
    )) as any[];
    const list = `ENUM(${SCORE_TYPES.map((t) => `'${t}'`).join(", ")})`;
    for (const c of cols as { t: string; type: string }[]) {
      if (SCORE_TYPES.every((t) => c.type.includes(`'${t}'`))) continue;
      await pool.query(`ALTER TABLE ${c.t} MODIFY score_type ${list} ${c.t === "judges" ? "DEFAULT NULL" : "NOT NULL"}`);
    }

    const [keys] = (await pool.query(
      `SELECT INDEX_NAME AS name, SUM(COLUMN_NAME = 'score_type') AS has_type FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'judge_scores' AND INDEX_NAME IN ('unique_judge_submission', 'unique_judge_submission_type')
       GROUP BY INDEX_NAME`
    )) as any[];
    if (keys.some((r: any) => Number(r.has_type))) return;
    const drop = keys.length ? "DROP INDEX unique_judge_submission, " : "";
    await pool.query(`ALTER TABLE judge_scores ${drop}ADD UNIQUE KEY unique_judge_submission_type (submission_id, judge_id, score_type)`);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/**
 * SQL for how many of their own marks a judge has given to video `vs` (one ? for the judge's id), and how many they
 * must give: 1 for a judge with one score type, all of them otherwise.
 */
export function judgeProgress(scoreType: ScoreType | null | undefined) {
  const types = typesFor(scoreType);
  const given = `(SELECT COUNT(DISTINCT mine.score_type) FROM judge_scores mine WHERE mine.submission_id = vs.id AND mine.judge_id = ? AND mine.score_type IN (${types.map((t) => `'${t}'`).join(", ")}))`;
  return { given, needed: types.length };
}
