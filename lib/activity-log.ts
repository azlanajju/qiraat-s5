// Activity log: who did what and when. Shown in the admin portal under "Logs".
// Logging never breaks the action itself: failures are only printed to the server log.
import { getPool } from "@/lib/db";
import { ADMIN_COOKIE, JUDGE_COOKIE, readSessionToken, type SessionPayload } from "@/lib/session";
import type { NextRequest } from "next/server";

export type ActorType = "admin" | "judge" | "student" | "system";

export interface LogEntry {
  actorType: ActorType;
  actorId?: number | null;
  actorName?: string | null;
  action: string; // e.g. "admin.login", "video.upload", "score.submit"
  entityType?: string | null; // e.g. "student", "submission", "judge"
  entityId?: number | null;
  details?: Record<string, unknown> | string | null;
  request?: NextRequest;
}

export function clientIp(request?: NextRequest): string | null {
  if (!request) return null;
  // nginx sets X-Real-IP to the real client address; X-Forwarded-For can contain values the browser made up.
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  const fwd = request.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",").pop()!.trim() : null;
}

export async function logActivity(entry: LogEntry): Promise<void> {
  try {
    const details = entry.details == null ? null : typeof entry.details === "string" ? entry.details : JSON.stringify(entry.details);
    await getPool().execute(
      `INSERT INTO activity_logs (actor_type, actor_id, actor_name, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.actorType,
        entry.actorId ?? null,
        entry.actorName ?? null,
        entry.action,
        entry.entityType ?? null,
        entry.entityId ?? null,
        details,
        clientIp(entry.request),
      ]
    );
  } catch (error) {
    console.error("Activity log write failed:", (error as Error).message);
  }
}

/** The logged-in admin for this request, with their display name from the database. */
export async function currentAdmin(request: NextRequest): Promise<{ id: number; name: string } | null> {
  const session = await readSessionToken(request.cookies.get(ADMIN_COOKIE)?.value, "admin");
  if (!session) return null;
  try {
    const [rows] = (await getPool().execute(`SELECT full_name, email FROM admins WHERE id = ? AND is_active = TRUE`, [session.id])) as any[];
    if (rows.length === 0) return null;
    return { id: session.id, name: rows[0].full_name || rows[0].email };
  } catch {
    return { id: session.id, name: session.name };
  }
}

/** Logged-in judge or admin (from the signed cookie), for attributing log entries. */
export async function currentActor(request: NextRequest): Promise<SessionPayload | null> {
  return (
    (await readSessionToken(request.cookies.get(ADMIN_COOKIE)?.value, "admin")) ??
    (await readSessionToken(request.cookies.get(JUDGE_COOKIE)?.value, "judge"))
  );
}
