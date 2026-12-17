import { currentAdmin, logActivity } from "@/lib/activity-log";
import { checkAdminPin } from "@/lib/admin-pin";
import { isEmail } from "@/lib/institutions";
import { ensureInstitutionsTable } from "@/lib/institutions-db";
import { getMailJob, mailSender, sendTest, startMailJob } from "@/lib/institutions-mail";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

/** Body: { pin, subject, text } with { test: "me@example.org" } or { ids: [1, 2] } */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const body = await request.json().catch(() => null);
  const denied = await checkAdminPin(request, admin, body?.pin, { action: "institution.pin_failed" });
  if (denied) return denied;
  if (!mailSender()) return fail(503, "Email is not set up on this server: the SMTP_ settings are missing from its env file.");
  const subject = typeof body.subject === "string" ? body.subject.replace(/\s+/g, " ").trim() : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!subject || !text || subject.length > 200 || text.length > 20_000) return fail(400, "The subject or message is empty or too long");

  if (body.test !== undefined) {
    const to = String(body.test).trim().toLowerCase();
    if (!isEmail(to)) return fail(400, "Enter a valid email address for the test");
    try {
      await sendTest(to, subject, text);
      await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "institution.email_test", details: { to }, request });
      return NextResponse.json({ success: true });
    } catch (error) {
      return fail(502, `The test was not sent. ${(error as Error).message}`);
    }
  }

  const ids = body.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 1000 || !ids.every((id) => Number.isInteger(id) && id > 0)) return fail(400, "There is nobody to send to.");
  try {
    await ensureInstitutionsTable();
    startMailJob([...new Set<number>(ids)], subject, text, admin);
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "institution.email_send", details: { institutions: ids.length, subject }, request });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(409, `Nothing was sent. ${(error as Error).message}`);
  }
}

/** Stops after the email being sent now. */
export async function DELETE(request: NextRequest) {
  if (!(await currentAdmin(request))) return fail(401, "Admin login required");
  const job = getMailJob();
  if (job?.running) job.stopRequested = true;
  return NextResponse.json({ success: true });
}
