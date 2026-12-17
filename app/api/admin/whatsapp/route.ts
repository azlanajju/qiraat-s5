// Everything the WhatsApp page shows for one message (?message=video|poster), apart from the log (admin login enforced by proxy.ts).
import { ensureWhatsappTables, getAudience, getJob, getTemplate, getMedia, isConfigured, settleInterrupted } from "@/lib/whatsapp";
import { deliveryState } from "@/lib/whatsapp-delivery";
import { isMessageKey } from "@/lib/whatsapp-messages";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("message") ?? "video";
  if (!isMessageKey(key)) return NextResponse.json({ success: false, error: "Unknown message" }, { status: 400 });
  try {
    await ensureWhatsappTables();
    await settleInterrupted();
    const { counts, waiting } = await getAudience(key);
    const media = await getMedia(key);
    let template = null;
    let problem: string | null = null;
    if (!isConfigured()) problem = "WhatsApp is not set up on this server: the WHATSAPP_CLOUD_ settings are missing from its env file.";
    else {
      try {
        const t = await getTemplate(key);
        const part = (type: string) => t.components.find((c) => c.type === type);
        template = { name: t.name, status: t.status, body: part("BODY")?.text ?? "", footer: part("FOOTER")?.text ?? "", button: part("BUTTONS")?.buttons?.[0] ?? null };
        if (t.status !== "APPROVED") problem = `WhatsApp has not approved this template (status: ${t.status}).`;
      } catch (e) {
        problem = `Could not reach WhatsApp: ${(e as Error).message}`;
      }
    }
    return NextResponse.json({
      success: true,
      message: key,
      delivery: isConfigured() ? await deliveryState() : null,
      problem,
      template,
      counts: { ...counts, waiting: waiting.length },
      job: getJob(),
      media: media?.file_name ? { fileName: media.file_name, expired: media.expired } : null,
    });
  } catch (error) {
    console.error("WhatsApp status error:", error);
    return NextResponse.json({ success: false, error: "Could not load the WhatsApp page" }, { status: 500 });
  }
}
