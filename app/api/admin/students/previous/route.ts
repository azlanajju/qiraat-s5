import { currentAdmin, logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { ensurePreviousTable, parsePreviousList } from "@/lib/previous-participants";
import { NextRequest, NextResponse } from "next/server";

const LAST_SEASON = 4;
const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

/** How many children from last year's list are loaded. */
export async function GET(request: NextRequest) {
  if (!(await currentAdmin(request))) return fail(401, "Admin login required");
  try {
    await ensurePreviousTable();
    const [rows] = (await getPool().query(`SELECT COUNT(*) AS n FROM previous_participants WHERE season = ?`, [LAST_SEASON])) as any[];
    return NextResponse.json({ success: true, season: LAST_SEASON, count: Number(rows[0].n) });
  } catch (error) {
    console.error("Previous participants count error:", error);
    return fail(500, "Could not read last year's list");
  }
}

/** Body: { text } with last year's registrations as CSV. Loading the same list again updates it. */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const body = await request.json().catch(() => null);
  if (typeof body?.text !== "string" || !body.text.trim()) return fail(400, "The file is empty");
  if (body.text.length > 5_000_000) return fail(400, "The file is too big");
  const parsed = parsePreviousList(body.text);
  if ("error" in parsed) return fail(400, parsed.error!);
  if (!parsed.rows.length) return fail(400, "No children could be read from the file");
  try {
    await ensurePreviousTable();
    for (let i = 0; i < parsed.rows.length; i += 500) {
      const part = parsed.rows.slice(i, i + 500).map((r) => [LAST_SEASON, ...r]);
      await getPool().query(
        `INSERT INTO previous_participants (season, old_id, full_name, phone_key, date_of_birth, city, state) VALUES ?
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone_key = VALUES(phone_key), date_of_birth = VALUES(date_of_birth), city = VALUES(city), state = VALUES(state)`,
        [part]
      );
    }
    const [rows] = (await getPool().query(`SELECT COUNT(*) AS n FROM previous_participants WHERE season = ?`, [LAST_SEASON])) as any[];
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "previous.import", details: { season: LAST_SEASON, read: parsed.rows.length, unreadable: parsed.invalid.length, total: Number(rows[0].n) }, request });
    return NextResponse.json({ success: true, read: parsed.rows.length, count: Number(rows[0].n), invalid: parsed.invalid.slice(0, 20), invalidCount: parsed.invalid.length });
  } catch (error) {
    console.error("Previous participants import error:", error);
    return fail(500, "Could not save last year's list. Nothing was changed.");
  }
}
