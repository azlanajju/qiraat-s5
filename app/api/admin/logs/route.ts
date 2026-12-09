// Activity log list for the admin portal (admin login enforced by proxy.ts).
import { getPool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(sp.get("page") || "1") || 1);
    const limit = Math.min(200, Math.max(1, parseInt(sp.get("limit") || "50") || 50));
    const offset = (page - 1) * limit;
    const actorType = sp.get("actorType");
    const action = sp.get("action");
    const search = sp.get("search")?.trim();
    const dateFrom = sp.get("dateFrom");
    const dateTo = sp.get("dateTo");

    const where: string[] = [];
    const params: (string | number)[] = [];
    if (actorType && ["admin", "judge", "student", "system"].includes(actorType)) {
      where.push("actor_type = ?");
      params.push(actorType);
    }
    if (action) {
      // "video" matches video.upload and video.upload_by_admin, etc.
      where.push("action LIKE ?");
      params.push(`${action}%`);
    }
    if (search) {
      where.push("(actor_name LIKE ? OR details LIKE ? OR ip_address LIKE ? OR CAST(entity_id AS CHAR) = ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, search.replace(/^S-?/i, ""));
    }
    if (dateFrom) {
      where.push("created_at >= ?");
      params.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
      where.push("created_at <= ?");
      params.push(`${dateTo} 23:59:59`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const pool = getPool();
    const [countRows] = (await pool.execute(`SELECT COUNT(*) AS total FROM activity_logs ${whereSql}`, params)) as any[];
    // LIMIT/OFFSET are validated integers above, so they are safe to inline (mysql2 execute dislikes them as params).
    const [rows] = (await pool.execute(
      `SELECT id, actor_type, actor_id, actor_name, action, entity_type, entity_id, details, ip_address, created_at
       FROM activity_logs ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    )) as any[];

    const total = Number(countRows[0]?.total || 0);
    return NextResponse.json({
      success: true,
      logs: rows.map((r: any) => {
        let details: unknown = r.details;
        try {
          details = r.details ? JSON.parse(r.details) : null;
        } catch {
          /* plain text */
        }
        return { ...r, details };
      }),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error: any) {
    if (error?.code === "ER_NO_SUCH_TABLE") {
      return NextResponse.json({ success: false, error: "The activity log table does not exist yet. Run the database setup (/api/db/init) once." }, { status: 500 });
    }
    console.error("Logs fetch error:", error);
    return NextResponse.json({ success: false, error: "Failed to load logs" }, { status: 500 });
  }
}
