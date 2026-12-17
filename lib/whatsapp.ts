// WhatsApp announcements: sends an approved template (video or poster, with a "Register Now" button) and logs every message.
// "accepted" means WhatsApp took the message. Delivery is reported later (lib/whatsapp-delivery.ts).
import { logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { normalisePhone } from "@/lib/phone";
import { MESSAGES, type MessageKey } from "@/lib/whatsapp-messages";

const WORKERS = 4;
const PAUSE_MS = 400;
const MAX_FAILURES_IN_A_ROW = 10;
const MEDIA_DAYS = 25; // WhatsApp keeps an uploaded file for 30 days

// Problems with the account, token, template or payment: every later message would fail too, so stop.
const STOP_CODES = new Set([0, 3, 10, 100, 190, 368, 131005, 131008, 131009, 131031, 131037, 131042, 131045, 131048, 131053, 132000, 132001, 132005, 132007, 132012, 132015, 132016, 133010]);
const SLOW_DOWN_CODES = new Set([4, 80007, 130429, 131056]);

export interface Recipient {
  phone: string;
  name: string | null;
}

export interface SendJob {
  messageKey: MessageKey;
  kind: "campaign" | "custom";
  total: number;
  accepted: number;
  failed: number;
  unknown: number;
  running: boolean;
  stopRequested: boolean;
  message: string | null; // why it stopped early
  startedBy: string;
  startedAt: string;
}

export interface Template {
  name: string;
  status: string;
  language: string;
  components: { type: string; format?: string; text?: string; example?: { header_handle?: string[] }; buttons?: { text: string; url?: string }[] }[];
}

// On globalThis so that all API routes see the same job.
const store = globalThis as unknown as { whatsappJob?: SendJob | null; whatsappTemplates?: Partial<Record<MessageKey, { at: number; value: Template }>> };

export const getJob = () => store.whatsappJob ?? null;
export const requestStop = () => {
  if (store.whatsappJob?.running) store.whatsappJob.stopRequested = true;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const isConfigured = () => !!(process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID && process.env.WHATSAPP_CLOUD_ACCESS_TOKEN);

export function api(path: string): string {
  // A mock server may be used for testing, but only on this machine, so the token cannot be sent elsewhere.
  const mock = process.env.WHATSAPP_MOCK_PORT;
  return `${mock ? `http://127.0.0.1:${Number(mock)}` : "https://graph.facebook.com"}/${process.env.WHATSAPP_CLOUD_API_VERSION || "v25.0"}/${path}`;
}
export const auth = () => ({ Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_ACCESS_TOKEN}` });

let tablesReady: Promise<void> | null = null;
export function ensureWhatsappTables(): Promise<void> {
  tablesReady ??= (async () => {
    const pool = getPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS whatsapp_contacts (
        phone VARCHAR(20) NOT NULL PRIMARY KEY,
        name VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    // campaign_key is only set for "send to old contacts"; being unique, it makes a second send to the same person impossible.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS whatsapp_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        kind ENUM('campaign', 'custom') NOT NULL,
        template VARCHAR(128) NOT NULL,
        campaign_key VARCHAR(160) NULL UNIQUE,
        phone VARCHAR(20) NOT NULL,
        name VARCHAR(255) NULL,
        status ENUM('sending', 'accepted', 'failed', 'unknown') NOT NULL,
        wa_message_id VARCHAR(255) NULL,
        error_code INT NULL,
        error_message TEXT NULL,
        sent_by VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_phone (phone),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    // What Meta reports afterwards. Added later, so older databases get the columns here.
    await pool
      .query(
        `ALTER TABLE whatsapp_messages
          ADD COLUMN delivery ENUM('sent', 'failed', 'delivered', 'read') NULL,
          ADD COLUMN delivered_at TIMESTAMP NULL,
          ADD COLUMN read_at TIMESTAMP NULL,
          ADD INDEX idx_wa_message_id (wa_message_id)`
      )
      .catch((e) => {
        if (e.code !== "ER_DUP_FIELDNAME") throw e;
      });
    // One row per message (MESSAGES[..].mediaRow): the file on WhatsApp that goes with it, video or poster.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS whatsapp_video (
        id TINYINT NOT NULL PRIMARY KEY,
        media_id VARCHAR(64) NOT NULL,
        file_name VARCHAR(255) NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  })().catch((e) => {
    tablesReady = null;
    throw e;
  });
  return tablesReady;
}

export async function getTemplate(key: MessageKey, fresh = false): Promise<Template> {
  const cache = (store.whatsappTemplates ??= {});
  const cached = cache[key];
  if (!fresh && cached && Date.now() - cached.at < 5 * 60_000) return cached.value;
  const res = await fetch(api(`${MESSAGES[key].templateId}?fields=name,status,language,components`), { headers: auth(), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const data = await res.json();
  if (!data.name) throw new Error(data.error?.message || "Could not read the template from WhatsApp");
  cache[key] = { at: Date.now(), value: data };
  return data;
}

async function uploadMedia(file: Blob, mimeType: string, fileName: string): Promise<string> {
  const form = new FormData();
  form.set("messaging_product", "whatsapp");
  form.set("type", mimeType);
  form.set("file", new Blob([file], { type: mimeType }), fileName);
  const res = await fetch(api(`${process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID}/media`), { method: "POST", headers: auth(), body: form, signal: AbortSignal.timeout(180_000) });
  const data = await res.json();
  if (!data.id) throw new Error(`WhatsApp did not accept the file: ${data.error?.message ?? res.status}`);
  return data.id;
}

/** The real type of a video or picture, read from its first bytes. Null if WhatsApp can't use it. */
export async function mediaType(file: Blob): Promise<"video/mp4" | "image/jpeg" | "image/png" | null> {
  const head = Buffer.from(await file.slice(0, 8).arrayBuffer());
  if (head.toString("latin1", 4, 8) === "ftyp") return "video/mp4";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.toString("latin1", 1, 4) === "PNG") return "image/png";
  return null;
}

/** file_name is NULL when the template's own video or poster is in use. */
export async function getMedia(key: MessageKey): Promise<{ media_id: string; file_name: string | null; uploaded_at: string; expired: boolean } | null> {
  const [rows] = (await getPool().query(`SELECT media_id, file_name, uploaded_at, uploaded_at < NOW() - INTERVAL ${MEDIA_DAYS} DAY AS expired FROM whatsapp_video WHERE id = ?`, [MESSAGES[key].mediaRow])) as any[];
  return rows[0] ? { ...rows[0], expired: !!rows[0].expired } : null;
}

export async function setMedia(key: MessageKey, file: Blob, fileName: string | null): Promise<void> {
  const type = await mediaType(file);
  if (!type?.startsWith(`${MESSAGES[key].media}/`)) throw new Error(key === "video" ? "The video must be an MP4 file" : "The poster must be a JPG or PNG picture");
  const mediaId = await uploadMedia(file, type, fileName ?? `registration-${key}.${type.split("/")[1]}`);
  await getPool().query(`REPLACE INTO whatsapp_video (id, media_id, file_name) VALUES (?, ?, ?)`, [MESSAGES[key].mediaRow, mediaId, fileName]);
}

export const clearMedia = (key: MessageKey) => getPool().query(`DELETE FROM whatsapp_video WHERE id = ?`, [MESSAGES[key].mediaRow]);

/** The file to send: the one an admin uploaded, otherwise the one that was approved with the template. */
async function mediaIdForSending(key: MessageKey, template: Template): Promise<string> {
  const saved = await getMedia(key);
  if (saved && !saved.expired) return saved.media_id;
  if (saved?.file_name) throw new Error(`The uploaded ${key} has expired on WhatsApp. Please upload it again.`);
  const url = template.components.find((c) => c.type === "HEADER")?.example?.header_handle?.[0];
  if (!url) throw new Error(`The template has no ${key}. Please upload one.`);
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Could not read the template's ${key}. Please upload one.`);
  await setMedia(key, await res.blob(), null);
  return (await getMedia(key))!.media_id;
}

/** Old contacts who have not registered this season and have not had this message yet. */
export async function getAudience(key: MessageKey) {
  const pool = getPool();
  const [contacts] = (await pool.query(`SELECT phone, name FROM whatsapp_contacts ORDER BY created_at, phone`)) as any[];
  const [students] = (await pool.query(`SELECT phone FROM students`)) as any[];
  const [messages] = (await pool.query(`SELECT phone, status, kind, template FROM whatsapp_messages`)) as any[];
  const registered = new Set(students.map((s: any) => normalisePhone(s.phone)));
  const messaged = new Set<string>();
  const gotOther = new Set<string>();
  const failedCampaign = new Set<string>();
  for (const m of messages) {
    if (m.template !== MESSAGES[key].templateName) {
      if (m.status !== "failed") gotOther.add(m.phone);
    } else if (m.status !== "failed") messaged.add(m.phone);
    else if (m.kind === "campaign") failedCampaign.add(m.phone);
  }
  const counts = { contacts: contacts.length, registered: 0, messaged: 0, failed: 0, waitingGotOther: 0 };
  const waiting: Recipient[] = [];
  const failed: Recipient[] = [];
  for (const c of contacts as Recipient[]) {
    if (messaged.has(c.phone)) counts.messaged++;
    else if (registered.has(c.phone)) counts.registered++;
    else if (failedCampaign.has(c.phone)) {
      counts.failed++;
      failed.push(c);
    } else {
      waiting.push(c);
      if (gotOther.has(c.phone)) counts.waitingGotOther++;
    }
  }
  return { counts, waiting, failed };
}

/** Messages left half-sent by a restart: we cannot know whether they went out, so they are never resent automatically. */
export async function settleInterrupted() {
  if (getJob()?.running) return;
  await getPool().query(`UPDATE whatsapp_messages SET status = 'unknown', error_message = 'The server restarted while sending' WHERE status = 'sending' AND created_at < NOW() - INTERVAL 5 MINUTE`);
}

/** Stops a running send if this error would hit every later message too. */
export function accountProblem(code: number, error: string | null | undefined): boolean {
  if (!STOP_CODES.has(code)) return false;
  const job = getJob();
  if (job?.running) job.message ||= `Stopped: account or template problem ${code}: ${error}`;
  return true;
}

type Result = { status: "accepted" | "failed" | "unknown"; id?: string; code?: number; error?: string | null };

/** Only an answer from WhatsApp counts as accepted or failed; a lost connection is "unknown". */
async function sendOne(rowId: number, to: string, template: Template, media: "video" | "image", mediaId: string): Promise<Result> {
  for (let attempt = 1; ; attempt++) {
    let res: Response, data: any;
    try {
      res = await fetch(api(`${process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID}/messages`), {
        method: "POST",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          biz_opaque_callback_data: `qs5:${rowId}`, // comes back with every delivery update
          template: { name: template.name, language: { code: template.language }, components: [{ type: "header", parameters: [{ type: media, [media]: { id: mediaId } }] }] },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      data = await res.json();
    } catch (e) {
      return { status: "unknown", error: `No answer from WhatsApp: ${(e as Error).message}` };
    }
    const sent = data.messages?.[0];
    if (sent?.id) return { status: "accepted", id: sent.id, error: sent.message_status && sent.message_status !== "accepted" ? sent.message_status : null };
    const code = data.error?.code;
    if (typeof code !== "number") return { status: "unknown", error: `Unexpected answer (HTTP ${res.status})` };
    if (SLOW_DOWN_CODES.has(code) && attempt < 5) {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    return { status: "failed", code, error: [data.error.message, data.error.error_data?.details].filter(Boolean).join(" | ") };
  }
}

/** Writes the number to the log before sending. Returns null if this person already has the campaign message. */
async function claim(kind: SendJob["kind"], template: string, r: Recipient, sentBy: string): Promise<number | null> {
  const pool = getPool();
  const key = kind === "campaign" ? `${template}:${r.phone}` : null;
  const [res] = (await pool.query(`INSERT IGNORE INTO whatsapp_messages (kind, template, campaign_key, phone, name, status, sent_by) VALUES (?, ?, ?, ?, ?, 'sending', ?)`, [kind, template, key, r.phone, r.name, sentBy])) as any[];
  if (res.affectedRows === 1) return res.insertId;
  // A refused message may be tried again, in the same log row.
  const [retry] = (await pool.query(`UPDATE whatsapp_messages SET status = 'sending', sent_by = ?, created_at = NOW(), wa_message_id = NULL, delivery = NULL, delivered_at = NULL, read_at = NULL WHERE campaign_key = ? AND status = 'failed'`, [sentBy, key])) as any[];
  if (retry.affectedRows !== 1) return null;
  const [rows] = (await pool.query(`SELECT id FROM whatsapp_messages WHERE campaign_key = ?`, [key])) as any[];
  return rows[0].id;
}

/**
 * Starts sending in the background and returns at once. Throws (and sends nothing) if a send is already running
 * or the template or its file is not ready.
 */
export async function startJob(messageKey: MessageKey, kind: SendJob["kind"], recipients: Recipient[], admin: { id: number; name: string }): Promise<void> {
  if (store.whatsappJob?.running) throw new Error("Messages are already being sent. Wait for that to finish or stop it first.");
  const job: SendJob = { messageKey, kind, total: recipients.length, accepted: 0, failed: 0, unknown: 0, running: true, stopRequested: false, message: null, startedBy: admin.name, startedAt: new Date().toISOString() };
  const previous = store.whatsappJob ?? null;
  store.whatsappJob = job; // set before the first await, so two clicks cannot start two jobs
  let template: Template, mediaId: string;
  try {
    template = await getTemplate(messageKey, true);
    if (template.status !== "APPROVED") throw new Error(`WhatsApp has not approved this template (status: ${template.status}).`);
    mediaId = await mediaIdForSending(messageKey, template);
  } catch (e) {
    store.whatsappJob = previous;
    throw e;
  }

  const run = async () => {
    let next = 0;
    let inARow = 0;
    const worker = async () => {
      while (!job.stopRequested && !job.message && next < recipients.length) {
        const r = recipients[next++];
        const id = await claim(kind, template.name, r, admin.name);
        if (id === null) {
          job.total--;
          continue;
        }
        const result = await sendOne(id, r.phone, template, MESSAGES[messageKey].media, mediaId);
        job[result.status]++;
        // Only if still "sending": a delivery update may already have settled this row.
        await getPool().query(`UPDATE whatsapp_messages SET status = ?, wa_message_id = ?, error_code = ?, error_message = ? WHERE id = ? AND status = 'sending'`, [result.status, result.id ?? null, result.code ?? null, result.error ?? null, id]);
        inARow = result.status === "accepted" ? 0 : inARow + 1;
        if (result.code !== undefined && accountProblem(result.code, result.error)) break;
        if (inARow >= MAX_FAILURES_IN_A_ROW) job.message ||= `Stopped after ${MAX_FAILURES_IN_A_ROW} failures in a row. Last one: ${result.error}`;
        await sleep(PAUSE_MS);
      }
    };
    const results = await Promise.allSettled(Array.from({ length: WORKERS }, worker));
    const crash = results.find((r) => r.status === "rejected");
    if (crash) {
      console.error("WhatsApp send error:", crash.reason);
      job.message ||= "Stopped because of a server error. Check the log before continuing.";
    } else if (job.stopRequested) job.message ||= `Stopped by an admin with ${job.total - job.accepted - job.failed - job.unknown} left.`;
    job.running = false;
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.finished", details: { message: messageKey, kind, accepted: job.accepted, failed: job.failed, unknown: job.unknown, note: job.message } });
  };
  void run();
}
