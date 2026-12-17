import { currentAdmin, logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { isStatus } from "@/lib/institutions";
import { ensureInstitutionsTable } from "@/lib/institutions-db";
import { NextRequest, NextResponse } from "next/server";

/** Body: { status } and/or { notes }. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const id = Number((await params).id);
  const body = await request.json().catch(() => null);
  const set: string[] = [];
  const values: (string | null)[] = [];
  if (body?.status !== undefined) {
    if (!isStatus(body.status)) return fail(400, "Unknown status");
    set.push("status = ?", "email_error = NULL");
    values.push(body.status);
  }
  if (body?.notes !== undefined) {
    if (typeof body.notes !== "string" || body.notes.length > 2000) return fail(400, "The note is too long");
    set.push("notes = ?");
    values.push(body.notes.trim() || null);
  }
  if (!Number.isInteger(id) || id < 1 || !set.length) return fail(400, "Nothing to change");
  try {
    await ensureInstitutionsTable();
    const [res] = (await getPool().query(`UPDATE institutions SET ${set.join(", ")}, updated_by = ?, updated_at = NOW() WHERE id = ?`, [...values, admin.name, id])) as any[];
    if (!res.affectedRows) return fail(404, "Institution not found");
    if (body.status !== undefined) await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "institution.status", entityType: "institution", entityId: id, details: { status: body.status }, request });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Institution update error:", error);
    return fail(500, "Could not save the change");
  }
}
