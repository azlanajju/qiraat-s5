// Possible duplicate registrations and videos (admin login enforced by proxy.ts).
import { getPool } from "@/lib/db";
import { findDuplicateGroups, type DuplicateStudent, type DuplicateVideo } from "@/lib/duplicates";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const pool = getPool();
    const [students] = (await pool.execute(
      `SELECT id, full_name, phone, DATE_FORMAT(date_of_birth, '%Y-%m-%d') AS dob, city, state, created_at, id_card_key FROM students ORDER BY id`
    )) as any[];
    const [videos] = (await pool.execute(
      `SELECT vs.id, vs.student_id, vs.created_at, vs.processing_status, vs.uploaded_by_admin_name, COUNT(js.id) AS score_count
       FROM video_submissions vs LEFT JOIN judge_scores js ON js.submission_id = vs.id
       GROUP BY vs.id, vs.student_id, vs.created_at, vs.processing_status, vs.uploaded_by_admin_name
       ORDER BY vs.id`
    )) as any[];

    const videosByStudent = new Map<number, DuplicateVideo[]>();
    for (const v of videos) {
      const list = videosByStudent.get(v.student_id) ?? [];
      list.push({ id: v.id, createdAt: v.created_at, status: v.processing_status, uploadedByAdmin: v.uploaded_by_admin_name, scoreCount: Number(v.score_count) });
      videosByStudent.set(v.student_id, list);
    }
    const list: DuplicateStudent[] = students.map((s: any) => ({
      id: s.id,
      fullName: s.full_name,
      phone: s.phone,
      dateOfBirth: s.dob,
      city: s.city,
      state: s.state,
      createdAt: s.created_at,
      hasIdCard: !!s.id_card_key,
      videos: videosByStudent.get(s.id) ?? [],
    }));
    return NextResponse.json({ success: true, groups: findDuplicateGroups(list), totalStudents: list.length });
  } catch (error) {
    console.error("Duplicates fetch error:", error);
    return NextResponse.json({ success: false, error: "Failed to check for duplicates" }, { status: 500 });
  }
}
