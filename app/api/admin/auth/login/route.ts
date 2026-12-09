import { logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/session";
import bcrypt from "bcrypt";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "Email and password are required" }, { status: 400 });
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
      // Find admin by email
      const [admins] = (await connection.execute(
        `SELECT id, email, password_hash, full_name, is_active 
         FROM admins 
         WHERE email = ? AND is_active = TRUE`,
        [email.toLowerCase().trim()]
      )) as any[];

      if (admins.length === 0) {
        await logActivity({ actorType: "admin", actorName: email, action: "admin.login_failed", details: "Unknown email", request });
        return NextResponse.json({ success: false, error: "Invalid email or password" }, { status: 401 });
      }

      const admin = admins[0];

      // Verify password
      const isValidPassword = await bcrypt.compare(password, admin.password_hash);

      if (!isValidPassword) {
        await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.full_name || admin.email, action: "admin.login_failed", details: "Wrong password", request });
        return NextResponse.json({ success: false, error: "Invalid email or password" }, { status: 401 });
      }

      await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.full_name || admin.email, action: "admin.login", request });

      // Create session (using cookie)
      const response = NextResponse.json({
        success: true,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.full_name,
        },
      });

      // Set session cookie (use secure only if actually using HTTPS)
      // Check if request is over HTTPS (either directly or via proxy)
      const protocol = request.headers.get("x-forwarded-proto") || 
                      (request.url.startsWith("https://") ? "https" : "http");
      const isSecure = protocol === "https" || process.env.FORCE_SECURE_COOKIES === "true";
      
      response.cookies.set(ADMIN_COOKIE, await createSessionToken("admin", admin.id, admin.email), sessionCookieOptions(isSecure));

      return response;
    } finally {
      connection.release();
    }
  } catch (error: any) {
    console.error("Admin login error:", error);
    return NextResponse.json({ success: false, error: "Failed to login", details: error.message }, { status: 500 });
  }
}

