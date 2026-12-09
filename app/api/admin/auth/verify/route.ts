import { getPool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, readSessionToken } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = await readSessionToken(request.cookies.get(ADMIN_COOKIE)?.value, "admin");
    if (!session) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Verify admin exists and is active
      const [admins] = (await connection.execute(
        `SELECT id, email, full_name, is_active 
         FROM admins 
         WHERE id = ? AND is_active = TRUE`,
        [session.id]
      )) as any[];

      if (admins.length === 0) {
        return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
      }

      const admin = admins[0];

      return NextResponse.json({
        success: true,
        authenticated: true,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.full_name,
        },
      });
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Admin verify error:", error);
    return NextResponse.json({ success: false, authenticated: false, error: error.message }, { status: 500 });
  }
}

