// PIN-protected deletes for the admin portal (PIN check: lib/admin-pin.ts).
// The deleted rows are copied into the activity log in the same transaction, and S3 files are left in place,
// so a mistaken delete can still be put back by hand.
import { clientIp, currentAdmin } from "@/lib/activity-log";
import { checkAdminPin } from "@/lib/admin-pin";
import { getPool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

export async function handleDelete(request: NextRequest, rawId: string, type: "student" | "submission"): Promise<NextResponse> {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");

  if (!/^[1-9]\d*$/.test(rawId)) return fail(400, "Invalid ID");
  const id = Number(rawId);

  const body = await request.json().catch(() => null);
  const denied = await checkAdminPin(request, admin, body?.pin, { action: "delete.pin_failed", entityType: type, entityId: id });
  if (denied) return denied;

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const isStudent = type === "student";
    const [rows] = (await connection.execute(`SELECT * FROM ${isStudent ? "students" : "video_submissions"} WHERE id = ? FOR UPDATE`, [id])) as any[];
    if (rows.length === 0) {
      await connection.rollback();
      return fail(404, isStudent ? "This registration no longer exists." : "This video no longer exists.");
    }

    const videos = isStudent ? ((await connection.execute(`SELECT * FROM video_submissions WHERE student_id = ? FOR UPDATE`, [id])) as any[])[0] : rows;
    const [scores] = (await connection.execute(
      `SELECT js.* FROM judge_scores js JOIN video_submissions vs ON vs.id = js.submission_id WHERE ${isStudent ? "vs.student_id" : "vs.id"} = ?`,
      [id]
    )) as any[];
    const studentName = isStudent ? rows[0].full_name : ((await connection.execute(`SELECT full_name FROM students WHERE id = ?`, [rows[0].student_id])) as any[])[0][0]?.full_name;

    const details = { studentId: isStudent ? id : rows[0].student_id, studentName, videoCount: videos.length, scoreCount: scores.length, deleted: { student: isStudent ? rows[0] : undefined, videos, scores } };
    await connection.execute(
      `INSERT INTO activity_logs (actor_type, actor_id, actor_name, action, entity_type, entity_id, details, ip_address) VALUES ('admin', ?, ?, ?, ?, ?, ?, ?)`,
      [admin.id, admin.name, isStudent ? "student.delete" : "video.delete", type, id, JSON.stringify(details), clientIp(request)]
    );
    // Foreign keys remove the videos and scores that belong to the deleted row.
    await connection.execute(`DELETE FROM ${isStudent ? "students" : "video_submissions"} WHERE id = ?`, [id]);
    await connection.commit();
    return NextResponse.json({ success: true });
  } catch (error) {
    await connection.rollback().catch(() => {});
    console.error("Admin delete failed:", error);
    return fail(500, "Could not delete. Nothing was changed.");
  } finally {
    connection.release();
  }
}
