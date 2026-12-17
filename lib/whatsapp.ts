// WhatsApp announcements: sends the approved template (video + "Register Now" button) and logs every message.
// "accepted" means WhatsApp took the message. It does not prove that it was delivered or read.
import { logActivity } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { normalisePhone } from "@/lib/phone";

const TEMPLATE_ID = "3211714385690229";
const WORKERS = 4;
const PAUSE_MS = 400;
const MAX_FAILURES_IN_A_ROW = 10;
const MEDIA_DAYS = 25; // WhatsApp keeps an uploaded video for 30 days

// Problems with the account, token, template or payment: every later message would fail too, so stop.
const STOP_CODES = new Set([0, 3, 10, 100, 190, 368, 131005, 131008, 131009, 131031, 131037, 131042, 131045, 131048, 131053, 132000, 132001, 132005, 132007, 132012, 132015, 132016, 133010]);
const SLOW_DOWN_CODES = new Set([4, 80007, 130429, 131056]);

export interface Recipient {
  phone: string;
  name: string | null;
}

export interface SendJob {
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
const store = globalThis as unknown as { whatsappJob?: SendJob | null; whatsappTemplate?: { at: number; value: Template } };

export const getJob = () => store.whatsappJob ?? null;
export const requestStop = () => {
  if (store.whatsappJob?.running) store.whatsappJob.stopRequested = true;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const isConfigured = () => !!(process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID && process.env.WHATSAPP_CLOUD_ACCESS_TOKEN);

function api(path: string): string {
  // A mock server may be used for testing, but only on this machine, so the token cannot be sent elsewhere.
  const mock = process.env.WHATSAPP_MOCK_PORT;
  return `${mock ? `http://127.0.0.1:${Number(mock)}` : "https://graph.facebook.com"}/${process.env.WHATSAPP_CLOUD_API_VERSION || "v25.0"}/${path}`;
}
const auth = () => ({ Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_ACCESS_TOKEN}` });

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

export async function getTemplate(fresh = false): Promise<Template> {
  if (!fresh && store.whatsappTemplate && Date.now() - store.whatsappTemplate.at < 5 * 60_000) return store.whatsappTemplate.value;
  const res = await fetch(api(`${TEMPLATE_ID}?fields=name,status,language,components`), { headers: auth(), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const data = await res.json();
  if (!data.name) throw new Error(data.error?.message || "Could not read the template from WhatsApp");
  store.whatsappTemplate = { at: Date.now(), value: data };
  return data;
}

async function uploadMedia(video: Blob, fileName: string): Promise<string> {
  const form = new FormData();
  form.set("messaging_product", "whatsapp");
  form.set("type", "video/mp4");
  form.set("file", new Blob([video], { type: "video/mp4" }), fileName);
  const res = await fetch(api(`${process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID}/media`), { method: "POST", headers: auth(), body: form, signal: AbortSignal.timeout(180_000) });
  const data = await res.json();
  if (!data.id) throw new Error(`WhatsApp did not accept the video: ${data.error?.message ?? res.status}`);
  return data.id;
}

/** file_name is NULL when the template's own video is in use. */
export async function getVideo(): Promise<{ media_id: string; file_name: string | null; uploaded_at: string; expired: boolean } | null> {
  const [rows] = (await getPool().query(`SELECT media_id, file_name, uploaded_at, uploaded_at < NOW() - INTERVAL ${MEDIA_DAYS} DAY AS expired FROM whatsapp_video WHERE id = 1`)) as any[];
  return rows[0] ? { ...rows[0], expired: !!rows[0].expired } : null;
}

export async function setVideo(video: Blob, fileName: string | null): Promise<string> {
  const mediaId = await uploadMedia(video, fileName ?? "registration-video.mp4");
  await getPool().query(`REPLACE INTO whatsapp_video (id, media_id, file_name) VALUES (1, ?, ?)`, [mediaId, fileName]);
  return mediaId;
}

export const clearVideo = () => getPool().query(`DELETE FROM whatsapp_video WHERE id = 1`);

/** The video to send: the one an admin uploaded, otherwise the one that was approved with the template. */
async function videoIdForSending(template: Template): Promise<string> {
  const saved = await getVideo();
  if (saved && !saved.expired) return saved.media_id;
  if (saved?.file_name) throw new Error("The uploaded video has expired on WhatsApp. Please upload it again.");
  const url = template.components.find((c) => c.type === "HEADER")?.example?.header_handle?.[0];
  if (!url) throw new Error("The template has no video. Please upload one.");
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error("Could not read the template's video. Please upload one.");
  return setVideo(await res.blob(), null);
}

/** Old contacts who have not registered this season and have not been messaged yet. */
export async function getAudience() {
  const pool = getPool();
  const [contacts] = (await pool.query(`SELECT phone, name FROM whatsapp_contacts ORDER BY created_at, phone`)) as any[];
  const [students] = (await pool.query(`SELECT phone FROM students`)) as any[];
  const [messages] = (await pool.query(`SELECT phone, status, kind FROM whatsapp_messages`)) as any[];
  const registered = new Set(students.map((s: any) => normalisePhone(s.phone)));
  const messaged = new Set<string>();
  const failedCampaign = new Set<string>();
  for (const m of messages) {
    if (m.status !== "failed") messaged.add(m.phone);
    else if (m.kind === "campaign") failedCampaign.add(m.phone);
  }
  const counts = { contacts: contacts.length, registered: 0, messaged: 0, failed: 0 };
  const waiting: Recipient[] = [];
  const failed: Recipient[] = [];
  for (const c of contacts as Recipient[]) {
    if (messaged.has(c.phone)) counts.messaged++;
    else if (registered.has(c.phone)) counts.registered++;
    else if (failedCampaign.has(c.phone)) {
      counts.failed++;
      failed.push(c);
    } else waiting.push(c);
  }
  return { counts, waiting, failed };
}

/** Messages left half-sent by a restart: we cannot know whether they went out, so they are never resent automatically. */
export async function settleInterrupted() {
  if (getJob()?.running) return;
  await getPool().query(`UPDATE whatsapp_messages SET status = 'unknown', error_message = 'The server restarted while sending' WHERE status = 'sending' AND created_at < NOW() - INTERVAL 5 MINUTE`);
}

type Result = { status: "accepted" | "failed" | "unknown"; id?: string; code?: number; error?: string | null };

/** Only an answer from WhatsApp counts as accepted or failed; a lost connection is "unknown". */
async function sendOne(to: string, template: Template, videoId: string): Promise<Result> {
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
          template: { name: template.name, language: { code: template.language }, components: [{ type: "header", parameters: [{ type: "video", video: { id: videoId } }] }] },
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
  const [retry] = (await pool.query(`UPDATE whatsapp_messages SET status = 'sending', sent_by = ?, created_at = NOW() WHERE campaign_key = ? AND status = 'failed'`, [sentBy, key])) as any[];
  if (retry.affectedRows !== 1) return null;
  const [rows] = (await pool.query(`SELECT id FROM whatsapp_messages WHERE campaign_key = ?`, [key])) as any[];
  return rows[0].id;
}

/**
 * Starts sending in the background and returns at once. Throws (and sends nothing) if a send is already running
 * or the template or video is not ready.
 */
export async function startJob(kind: SendJob["kind"], recipients: Recipient[], admin: { id: number; name: string }): Promise<void> {
  if (store.whatsappJob?.running) throw new Error("Messages are already being sent. Wait for that to finish or stop it first.");
  const job: SendJob = { kind, total: recipients.length, accepted: 0, failed: 0, unknown: 0, running: true, stopRequested: false, message: null, startedBy: admin.name, startedAt: new Date().toISOString() };
  const previous = store.whatsappJob ?? null;
  store.whatsappJob = job; // set before the first await, so two clicks cannot start two jobs
  let template: Template, videoId: string;
  try {
    template = await getTemplate(true);
    if (template.status !== "APPROVED") throw new Error(`WhatsApp has not approved this template (status: ${template.status}).`);
    videoId = await videoIdForSending(template);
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
        const result = await sendOne(r.phone, template, videoId);
        job[result.status]++;
        await getPool().query(`UPDATE whatsapp_messages SET status = ?, wa_message_id = ?, error_code = ?, error_message = ? WHERE id = ?`, [result.status, result.id ?? null, result.code ?? null, result.error ?? null, id]);
        inARow = result.status === "accepted" ? 0 : inARow + 1;
        if (result.code !== undefined && STOP_CODES.has(result.code)) job.message ||= `Stopped: account or template problem ${result.code}: ${result.error}`;
        else if (inARow >= MAX_FAILURES_IN_A_ROW) job.message ||= `Stopped after ${MAX_FAILURES_IN_A_ROW} failures in a row. Last one: ${result.error}`;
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
    await logActivity({ actorType: "admin", actorId: admin.id, actorName: admin.name, action: "whatsapp.finished", details: { kind, accepted: job.accepted, failed: job.failed, unknown: job.unknown, note: job.message } });
  };
  void run();
}
