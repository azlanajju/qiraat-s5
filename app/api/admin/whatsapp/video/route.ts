import { currentAdmin, logActivity } from "@/lib/activity-log";
import { clearVideo, ensureWhatsappTables, getJob, isConfigured, setVideo } from "@/lib/whatsapp";
import { NextRequest, NextResponse } from "next/server";

const MAX_BYTES = 16 * 1024 * 1024; // WhatsApp's limit for videos
const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

async function handle(request: NextRequest, change: () => Promise<NextResponse | string>) {
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  if (!isConfigured()) return fail(503, "WhatsApp is not set up on this server.");
  if (getJob()?.running) return fail(409, "Wait until sending has finished.");
  try {
    await ensureWhatsappTables();
    const result = await change();
    if (typeof result !== "string") return result;
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.video", details: { video: result }, request });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("WhatsApp video error:", error);
    return fail(502, (error as Error).message || "Could not change the video");
  }
}

/** Uses this video in place of the template's own one. */
export async function POST(request: NextRequest) {
  return handle(request, async () => {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return fail(400, "Choose a video first");
    if (file.size > MAX_BYTES) return fail(400, "The video must be 16 MB or smaller");
    const head = Buffer.from(await file.slice(4, 8).arrayBuffer()).toString("latin1");
    if (head !== "ftyp") return fail(400, "The video must be an MP4 file");
    await setVideo(file, file.name.slice(0, 255));
    return file.name;
  });
}

/** Goes back to the video that was approved with the template. */
export async function DELETE(request: NextRequest) {
  return handle(request, async () => {
    await clearVideo();
    return "Template's own video";
  });
}
