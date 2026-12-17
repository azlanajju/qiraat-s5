// Meta calls this with delivery updates. Public on purpose: every update must carry Meta's signature.
import { isSignedByMeta, isVerifyToken, recordUpdates } from "@/lib/whatsapp-delivery";
import { NextRequest, NextResponse } from "next/server";

const MAX_BYTES = 4 * 1024 * 1024; // Meta sends at most 3 MB

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const challenge = sp.get("hub.challenge") ?? "";
  if (sp.get("hub.mode") !== "subscribe" || !isVerifyToken(sp.get("hub.verify_token")) || !/^\w{1,200}$/.test(challenge)) return new NextResponse("Forbidden", { status: 403 });
  return new NextResponse(challenge, { headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get("x-hub-signature-256");
  if (!signature || Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return new NextResponse("Forbidden", { status: 403 });
  const body = await request.text();
  if (!isSignedByMeta(body, signature)) return new NextResponse("Forbidden", { status: 403 });
  try {
    await recordUpdates(JSON.parse(body));
    return new NextResponse("OK");
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return new NextResponse("Error", { status: 500 }); // Meta tries again later
  }
}
