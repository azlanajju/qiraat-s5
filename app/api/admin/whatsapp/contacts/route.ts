import { currentAdmin, logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { parseContacts } from "@/lib/phone";
import { ensureWhatsappTables } from "@/lib/whatsapp";
import { NextRequest, NextResponse } from "next/server";

/** Adds old contacts. Body: { text } with one person per line. Numbers already in the list are left as they are. */
export async function POST(request: NextRequest) {
  const admin = await currentAdmin(request);
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.text !== "string" || !body.text.trim()) return NextResponse.json({ success: false, error: "Add at least one phone number" }, { status: 400 });
  try {
    await ensureWhatsappTables();
    const { contacts, invalid } = parseContacts(body.text);
    let added = 0;
    for (let i = 0; i < contacts.length; i += 500) {
      const part = contacts.slice(i, i + 500).map((c) => [c.phone, c.name]);
      const [res] = (await getPool().query(`INSERT IGNORE INTO whatsapp_contacts (phone, name) VALUES ?`, [part])) as any[];
      added += res.affectedRows;
    }
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.contacts_import", details: { added, alreadyThere: contacts.length - added, unreadable: invalid.length }, request });
    return NextResponse.json({ success: true, added, alreadyThere: contacts.length - added, invalid });
  } catch (error) {
    console.error("WhatsApp import error:", error);
    return NextResponse.json({ success: false, error: "Could not save the contacts" }, { status: 500 });
  }
}
