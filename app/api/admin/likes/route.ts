// Videos an admin has liked. The list is always the logged-in admin's own, never anyone else's.
// Other admins' likes only appear as a total per video, without names.
// Deliberately not written to the activity log, because every admin can read that.
import { currentAdmin } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

let tableReady: Promise<unknown> | null = null;
function ensureLikesTable() {
  tableReady ??= getPool()
    .query(
      `CREATE TABLE IF NOT EXISTS video_likes (
        admin_id INT NOT NULL,
        submission_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (admin_id, submission_id),
        FOREIGN KEY (submission_id) REFERENCES video_submissions(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    )
    .catch((e) => {
      tableReady = null;
      throw e;
    });
  return tableReady;
}

/** The ids of my liked videos and the total likes per video, or with ?details=1 the videos themselves, newest like first. */
export async function GET(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  try {
    await ensureLikesTable();
    if (request.nextUrl.searchParams.get("details") !== "1") {
      const [rows] = (await getPool().execute(`SELECT submission_id AS id, COUNT(*) AS n, SUM(admin_id = ?) AS mine FROM video_likes GROUP BY submission_id`, [admin.id])) as any[];
      return NextResponse.json({
        success: true,
        ids: rows.filter((r: any) => Number(r.mine)).map((r: any) => r.id),
        counts: Object.fromEntries(rows.map((r: any) => [r.id, Number(r.n)])),
      });
    }
    const [videos] = (await getPool().execute(
      `SELECT v.id, v.student_id, v.processing_status, v.created_at, s.full_name, s.city, s.state
       FROM video_likes l JOIN video_submissions v ON v.id = l.submission_id JOIN students s ON s.id = v.student_id
       WHERE l.admin_id = ? ORDER BY l.created_at DESC, v.id DESC`,
      [admin.id]
    )) as any[];
    return NextResponse.json({ success: true, videos });
  } catch (error) {
    console.error("Likes list error:", error);
    return fail(500, "Failed to load liked videos");
  }
}

/** Body: { submissionId, liked } */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const body = await request.json().catch(() => null);
  const id = body?.submissionId;
  if (!Number.isInteger(id) || id <= 0 || typeof body.liked !== "boolean") return fail(400, "Invalid request");
  try {
    await ensureLikesTable();
    if (body.liked) await getPool().execute(`INSERT INTO video_likes (admin_id, submission_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE admin_id = admin_id`, [admin.id, id]);
    else await getPool().execute(`DELETE FROM video_likes WHERE admin_id = ? AND submission_id = ?`, [admin.id, id]);
    const [[total]] = (await getPool().execute(`SELECT COUNT(*) AS n FROM video_likes WHERE submission_id = ?`, [id])) as any[];
    return NextResponse.json({ success: true, count: Number(total.n) });
  } catch (error: any) {
    if (error.code === "ER_NO_REFERENCED_ROW_2") return fail(404, "This video no longer exists");
    console.error("Like error:", error);
    return fail(500, "Could not save the like");
  }
}
