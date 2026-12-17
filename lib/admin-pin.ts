// PIN asked for before risky admin actions (deleting, sending WhatsApp messages).
// It is ADMIN_DELETE_PIN in the server's env file, never in the code.
import { logActivity } from "@/lib/activity-log";
import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

const MAX_WRONG_PINS = 5;
const LOCK_MS = 15 * 60 * 1000;
// On globalThis so that every API route shares one counter.
const store = globalThis as unknown as { adminWrongPins?: Map<number, { count: number; resetAt: number }> };
const wrongPins = (store.adminWrongPins ??= new Map());

const sha256 = (s: string) => createHash("sha256").update(s).digest();
const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status });

/** Returns an error response if the PIN is wrong, locked or not set up; null when it is correct. */
export async function checkAdminPin(
  request: NextRequest,
  admin: { id: number; name: string },
  pinInput: unknown,
  failure: { action: string; entityType?: string; entityId?: number }
): Promise<NextResponse | null> {
  const expected = process.env.ADMIN_DELETE_PIN?.trim();
  if (!expected) return fail(503, "The PIN is not set up yet: ADMIN_DELETE_PIN is missing on the server.");

  const now = Date.now();
  let attempts = wrongPins.get(admin.id);
  if (attempts && attempts.resetAt <= now) {
    wrongPins.delete(admin.id);
    attempts = undefined;
  }
  if (attempts && attempts.count >= MAX_WRONG_PINS) {
    return fail(429, `Too many wrong PINs. Try again in ${Math.ceil((attempts.resetAt - now) / 60000)} minutes.`);
  }
  const pin = typeof pinInput === "string" ? pinInput.trim() : "";
  if (!timingSafeEqual(sha256(pin), sha256(expected))) {
    wrongPins.set(admin.id, { count: (attempts?.count ?? 0) + 1, resetAt: now + LOCK_MS });
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, request, ...failure });
    return fail(403, "Wrong PIN");
  }
  wrongPins.delete(admin.id);
  return null;
}
