// Downloads the whole database as a compressed SQL file. Needs an admin login and the PIN, and is logged.
import { currentAdmin, logActivity } from "@/lib/activity-log";
import { checkAdminPin } from "@/lib/admin-pin";
import { dumpDatabase, openDumpConnection } from "@/lib/db-dump";
import { NextRequest, NextResponse } from "next/server";
import { pipeline, Readable } from "stream";
import { createGzip } from "zlib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST, so the PIN never appears in an address or a server access log.
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const denied = await checkAdminPin(request, admin, body?.pin, { action: "backup.pin_failed" });
  if (denied) return denied;

  try {
    const conn = await openDumpConnection();
    const gzip = createGzip();
    // If anything fails part-way the download is cut off with an error, so a partial file is never saved as complete.
    pipeline(Readable.from(dumpDatabase(conn)), gzip, (error) => {
      conn.destroy();
      if (error) console.error("Database backup did not finish:", error.message);
    });

    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "backup.download", request });

    const ist = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString();
    const file = `qiraat-s5-backup-${ist.slice(0, 10)}-${ist.slice(11, 16).replace(":", "")}.sql.gz`;
    return new NextResponse(Readable.toWeb(gzip) as ReadableStream, {
      headers: {
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="${file}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Database backup error:", (error as Error).message);
    return NextResponse.json({ success: false, error: "Could not create the backup" }, { status: 500 });
  }
}
