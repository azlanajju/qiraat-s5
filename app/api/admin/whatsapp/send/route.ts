import { currentAdmin, logActivity } from "@/lib/activity-log";
import { checkAdminPin } from "@/lib/admin-pin";
import { parsePhoneList } from "@/lib/phone";
import { ensureWhatsappTables, getAudience, isConfigured, startJob, type Recipient } from "@/lib/whatsapp";
import { isMessageKey } from "@/lib/whatsapp-messages";
import { NextRequest, NextResponse } from "next/server";

const MAX_CUSTOM = 100;
const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

/** Body: { pin, message: "video" | "poster" } with { kind: "custom", numbers } or { kind: "campaign" | "retry", limit? } */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const body = await request.json().catch(() => null);
  const denied = await checkAdminPin(request, admin, body?.pin, { action: "whatsapp.pin_failed" });
  if (denied) return denied;
  const message = body.message;
  if (!isMessageKey(message)) return fail(400, "Choose the video or the poster first. Refresh the page if you don't see the switch.");
  if (!isConfigured()) return fail(503, "WhatsApp is not set up on this server.");

  try {
    await ensureWhatsappTables();
    let recipients: Recipient[];
    if (body.kind === "custom") {
      const { phones, invalid } = parsePhoneList(String(body.numbers ?? ""));
      if (invalid.length) return fail(400, `These numbers can't be read: ${invalid.slice(0, 5).join(", ")}`);
      if (phones.length > MAX_CUSTOM) return fail(400, `Send to at most ${MAX_CUSTOM} numbers at a time here.`);
      recipients = phones.map((phone) => ({ phone, name: null }));
    } else if (body.kind === "campaign" || body.kind === "retry") {
      const limit = body.limit ?? null;
      if (limit !== null && !(Number.isInteger(limit) && limit > 0)) return fail(400, "The number of people must be a whole number above 0");
      const audience = await getAudience(message);
      recipients = (body.kind === "retry" ? audience.failed : audience.waiting).slice(0, limit ?? undefined);
    } else return fail(400, "Unknown request");
    if (recipients.length === 0) return fail(400, "There is nobody to send to.");

    await startJob(message, body.kind === "custom" ? "custom" : "campaign", recipients, admin);
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.send", details: { message, kind: body.kind, people: recipients.length }, request });
    return NextResponse.json({ success: true, people: recipients.length });
  } catch (error) {
    console.error("WhatsApp send start error:", error);
    return fail(409, `Nothing was sent. ${(error as Error).message}`);
  }
}
