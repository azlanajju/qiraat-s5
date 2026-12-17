// Everything the WhatsApp page shows apart from the log (admin login enforced by proxy.ts).
import { ensureWhatsappTables, getAudience, getJob, getTemplate, getVideo, isConfigured, settleInterrupted } from "@/lib/whatsapp";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await ensureWhatsappTables();
    await settleInterrupted();
    const { counts, waiting } = await getAudience();
    const video = await getVideo();
    let template = null;
    let problem: string | null = null;
    if (!isConfigured()) problem = "WhatsApp is not set up on this server: the WHATSAPP_CLOUD_ settings are missing from its env file.";
    else {
      try {
        const t = await getTemplate();
        const part = (type: string) => t.components.find((c) => c.type === type);
        template = { name: t.name, status: t.status, body: part("BODY")?.text ?? "", footer: part("FOOTER")?.text ?? "", button: part("BUTTONS")?.buttons?.[0] ?? null };
        if (t.status !== "APPROVED") problem = `WhatsApp has not approved this template (status: ${t.status}).`;
      } catch (e) {
        problem = `Could not reach WhatsApp: ${(e as Error).message}`;
      }
    }
    return NextResponse.json({
      success: true,
      problem,
      template,
      counts: { ...counts, waiting: waiting.length },
      job: getJob(),
      video: video?.file_name ? { fileName: video.file_name, uploadedAt: video.uploaded_at, expired: video.expired } : null,
    });
  } catch (error) {
    console.error("WhatsApp status error:", error);
    return NextResponse.json({ success: false, error: "Could not load the WhatsApp page" }, { status: 500 });
  }
}
