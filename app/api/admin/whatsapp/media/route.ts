import { currentAdmin, logActivity } from "@/lib/activity-log";
import { clearMedia, ensureWhatsappTables, getJob, isConfigured, setMedia } from "@/lib/whatsapp";
import { isMessageKey, MESSAGES, type MessageKey } from "@/lib/whatsapp-messages";
import { NextRequest, NextResponse } from "next/server";

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

async function handle(request: NextRequest, change: (key: MessageKey) => Promise<NextResponse | string>) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const key = request.nextUrl.searchParams.get("message");
  if (!isMessageKey(key)) return fail(400, "Unknown message");
  if (!isConfigured()) return fail(503, "WhatsApp is not set up on this server.");
  if (getJob()?.running) return fail(409, "Wait until sending has finished.");
  try {
    await ensureWhatsappTables();
    const result = await change(key);
    if (typeof result !== "string") return result;
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.video", details: { message: key, file: result }, request });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("WhatsApp media error:", error);
    return fail(502, (error as Error).message || "Could not change the file");
  }
}

/** Uses this file in place of the template's own video or poster (?message=video|poster). */
export async function POST(request: NextRequest) {
  return handle(request, async (key) => {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return fail(400, "Choose a file first");
    const { maxMb } = MESSAGES[key];
    if (file.size > maxMb * 1024 * 1024) return fail(400, `The file must be ${maxMb} MB or smaller`);
    await setMedia(key, file, file.name.slice(0, 255));
    return file.name;
  });
}

/** Goes back to the file that was approved with the template. */
export async function DELETE(request: NextRequest) {
  return handle(request, async (key) => {
    await clearMedia(key);
    return "The template's own file";
  });
}
