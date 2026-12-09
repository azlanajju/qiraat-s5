import { currentActor, logActivity } from "@/lib/activity-log";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const actor = await currentActor(request);
  if (actor) await logActivity({ actorType: actor.role, actorId: actor.id, actorName: actor.name, action: "admin.logout", request });

  const response = NextResponse.json({ success: true, message: "Logged out successfully" });
  response.cookies.delete("admin_session");
  return response;
}

