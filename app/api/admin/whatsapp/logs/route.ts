// WhatsApp message log (admin login enforced by proxy.ts). ?format=csv downloads every matching row.
import { getPool } from "@/lib/db";
import { IST_TIME_ZONE, istToday } from "@/lib/date-utils";
import { ensureWhatsappTables } from "@/lib/whatsapp";
import { isMessageKey, MESSAGES } from "@/lib/whatsapp-messages";
import { NextRequest, NextResponse } from "next/server";

const COLUMNS = ["created_at", "template", "kind", "name", "phone", "status", "delivery", "delivered_at", "read_at", "error_code", "error_message", "sent_by", "wa_message_id"] as const;

function csvCell(v: unknown): string {
  let s = v == null ? "" : v instanceof Date ? v.toLocaleString("sv-SE", { timeZone: IST_TIME_ZONE }) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop Excel from running names as formulas
  return `"${s.replaceAll('"', '""')}"`;
}

const RESULTS: Record<string, string> = {
  read: "delivery = 'read'",
  delivered: "delivery IN ('delivered', 'read')",
  undelivered: "status = 'accepted' AND delivery = 'failed'",
  waiting: "status = 'accepted' AND (delivery IS NULL OR delivery = 'sent')",
  failed: "status = 'failed'",
  unknown: "status = 'unknown'",
  sending: "status = 'sending'",
};

export async function GET(request: NextRequest) {
  try {
    await ensureWhatsappTables();
    const sp = request.nextUrl.searchParams;
    const where: string[] = [];
    const params: string[] = [];
    const status = sp.get("status");
    if (status && Object.hasOwn(RESULTS, status)) where.push(`(${RESULTS[status]})`);
    const kind = sp.get("kind");
    if (kind === "campaign" || kind === "custom") {
      where.push("kind = ?");
      params.push(kind);
    }
    const message = sp.get("message");
    if (isMessageKey(message)) {
      where.push("template = ?");
      params.push(MESSAGES[message].templateName);
    }
    const search = sp.get("search")?.trim();
    if (search) {
      const digits = search.replace(/\D/g, "");
      where.push(digits ? "(name LIKE ? OR phone LIKE ?)" : "name LIKE ?");
      params.push(`%${search}%`);
      if (digits) params.push(`%${digits}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const pool = getPool();

    if (sp.get("format") === "csv") {
      const [rows] = (await pool.query(`SELECT ${COLUMNS.join(", ")} FROM whatsapp_messages ${whereSql} ORDER BY id DESC`, params)) as any[];
      const csv = "﻿" + [COLUMNS.join(","), ...rows.map((r: any) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\r\n") + "\r\n";
      return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="whatsapp_log_${istToday()}.csv"`, "Cache-Control": "no-store" } });
    }

    const limit = 50;
    const page = Math.max(1, parseInt(sp.get("page") || "1") || 1);
    const [count] = (await pool.query(`SELECT COUNT(*) AS total, ${["delivered", "read", "undelivered", "waiting"].map((k) => `COALESCE(SUM(${RESULTS[k]}), 0) AS \`${k}\``).join(", ")} FROM whatsapp_messages ${whereSql}`, params)) as any[];
    const [rows] = (await pool.query(`SELECT id, ${COLUMNS.join(", ")} FROM whatsapp_messages ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params)) as any[];
    const total = Number(count[0].total);
    return NextResponse.json({ success: true, logs: rows, summary: { delivered: Number(count[0].delivered), read: Number(count[0].read), undelivered: Number(count[0].undelivered), waiting: Number(count[0].waiting) }, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    console.error("WhatsApp log error:", error);
    return NextResponse.json({ success: false, error: "Could not load the log" }, { status: 500 });
  }
}
