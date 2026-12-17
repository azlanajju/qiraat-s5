import { requestStop } from "@/lib/whatsapp";
import { NextResponse } from "next/server";

/** Stops after the messages already on their way. No PIN, so it can be done quickly. */
export async function POST() {
  requestStop();
  return NextResponse.json({ success: true });
}
