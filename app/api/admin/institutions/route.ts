import { currentAdmin, logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { parseInstitutions } from "@/lib/institutions";
import { ensureInstitutionsTable } from "@/lib/institutions-db";
import { getMailJob, mailSender } from "@/lib/institutions-mail";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

/** The whole list (admin login enforced by proxy.ts). */
export async function GET() {
  try {
    await ensureInstitutionsTable();
    const [rows] = await getPool().query(`SELECT id, name, type, state, email, source_url, status, notes, email_error, updated_by, updated_at FROM institutions ORDER BY name, id`);
    return NextResponse.json({ success: true, institutions: rows, sender: mailSender(), job: getMailJob() });
  } catch (error) {
    console.error("Institutions error:", error);
    return fail(500, "Could not load the institutions");
  }
}

/** Adds institutions. Body: { text } as CSV or "name, email" lines. Emails already in the list are left as they are. */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const body = await request.json().catch(() => null);
  if (typeof body?.text !== "string" || !body.text.trim()) return fail(400, "Add at least one institution");
  if (body.text.length > 2_000_000) return fail(400, "That file is too large");
  try {
    await ensureInstitutionsTable();
    const { institutions, invalid } = parseInstitutions(body.text);
    let added = 0;
    for (let i = 0; i < institutions.length; i += 500) {
      const part = institutions.slice(i, i + 500).map((x) => [x.name, x.type, x.state, x.email, x.source_url]);
      const [res] = (await getPool().query(`INSERT IGNORE INTO institutions (name, type, state, email, source_url) VALUES ?`, [part])) as any[];
      added += res.affectedRows;
    }
    const alreadyThere = institutions.length - added;
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "institution.import", details: { added, alreadyThere, unreadable: invalid.length }, request });
    return NextResponse.json({ success: true, added, alreadyThere, invalid });
  } catch (error) {
    console.error("Institutions import error:", error);
    return fail(500, "Could not save the institutions");
  }
}
