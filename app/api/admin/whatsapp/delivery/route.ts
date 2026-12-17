import { currentAdmin, logActivity } from "@/lib/activity-log";
import { turnOnDelivery } from "@/lib/whatsapp-delivery";
import { NextRequest, NextResponse } from "next/server";

/** Asks Meta to send delivery updates to this site. */
export async function POST(request: NextRequest) {
  const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });
  const admin = await currentAdmin(request);
  if (!admin) return fail(401, "Admin login required");
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim();
  const local = /^(localhost|127\.|\[)/.test(host);
  if (!host || (local && !process.env.WHATSAPP_MOCK_PORT)) return fail(400, "Do this on the live site. Meta can't reach this computer.");
  try {
    await turnOnDelivery(`https://${host}`);
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.delivery", details: {}, request });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("WhatsApp delivery setup error:", error);
    return fail(502, (error as Error).message || "Could not turn on delivery updates");
  }
}
