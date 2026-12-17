// Delivery updates: after a message is accepted, Meta reports sent / delivered / read / failed to our webhook.
import { getPool } from "@/lib/db";
import { accountProblem, api, auth, ensureWhatsappTables } from "@/lib/whatsapp";
import { createHmac, timingSafeEqual } from "crypto";

const APP_ID = "2227173054787619";
const WABA_ID = "1467477208697226";
export const WEBHOOK_PATH = "/api/whatsapp/webhook";

const secret = () => process.env.WHATSAPP_APP_SECRET?.trim() || null;
const hmac = (text: string, key: string) => createHmac("sha256", key).update(text).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Made from the app secret, so there is nothing extra to set up. Meta sends it back when it checks our address. */
const verifyToken = (key: string) => hmac("whatsapp-webhook-verify", key);

export function isVerifyToken(token: string | null): boolean {
  const key = secret();
  return !!key && !!token && same(Buffer.from(token).toString("hex"), Buffer.from(verifyToken(key)).toString("hex"));
}

/** Only Meta knows the app secret, so only Meta can produce this signature. */
export function isSignedByMeta(rawBody: string, header: string | null): boolean {
  const key = secret();
  const given = header?.match(/^sha256=([0-9a-f]{64})$/)?.[1];
  return !!key && !!given && same(given, hmac(rawBody, key));
}

export async function recordUpdates(payload: any): Promise<void> {
  await ensureWhatsappTables();
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value;
      if (change?.field !== "messages" || value?.metadata?.phone_number_id !== process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID) continue;
      for (const s of value.statuses ?? []) await recordStatus(s);
    }
  }
}

// Updates can arrive twice or out of order, so a message only ever moves forward in this list.
const STEP = "FIELD(COALESCE(delivery, ''), 'sent', 'failed', 'delivered', 'read')";

async function recordStatus(s: any): Promise<void> {
  const step = ["sent", "failed", "delivered", "read"].indexOf(s?.status) + 1;
  const at = Number(s?.timestamp);
  if (!step || typeof s.id !== "string" || !Number.isFinite(at)) return;
  const pool = getPool();

  // The update can beat WhatsApp's own answer to us (or that answer was lost): find the row by the number we sent along.
  const rowId = /^qs5:(\d+)$/.exec(String(s.biz_opaque_callback_data ?? ""))?.[1];
  if (rowId) await pool.query(`UPDATE whatsapp_messages SET wa_message_id = ?, status = 'accepted', error_message = NULL WHERE id = ? AND wa_message_id IS NULL AND status IN ('sending', 'unknown')`, [s.id, rowId]);

  if (s.status === "failed") {
    const e = s.errors?.[0] ?? {};
    const code = typeof e.code === "number" ? e.code : null;
    const text = [...new Set([e.title, e.message, e.error_data?.details].filter(Boolean))].join(" | ") || null;
    const [res] = (await pool.query(`UPDATE whatsapp_messages SET error_code = ?, error_message = ?, delivery = 'failed' WHERE wa_message_id = ? AND ${STEP} < ?`, [code, text, s.id, step])) as any[];
    // Our account's fault, not the person's: stop sending, and let the Retry button pick this person up.
    if (res.affectedRows && code !== null && accountProblem(code, text)) await pool.query(`UPDATE whatsapp_messages SET status = 'failed' WHERE wa_message_id = ?`, [s.id]);
    return;
  }
  const times = s.status === "sent" ? "" : `delivered_at = COALESCE(delivered_at, FROM_UNIXTIME(?)), ${s.status === "read" ? "read_at = FROM_UNIXTIME(?), " : ""}error_code = NULL, error_message = NULL,`;
  const timeParams = s.status === "sent" ? [] : s.status === "read" ? [at, at] : [at];
  await pool.query(`UPDATE whatsapp_messages SET ${times} delivery = ? WHERE wa_message_id = ? AND ${STEP} < ?`, [...timeParams, s.status, s.id, step]);
}

const store = globalThis as unknown as { whatsappDelivery?: { at: number; on: boolean } };

/** "no-secret": WHATSAPP_APP_SECRET is missing. null: could not ask WhatsApp just now. */
export async function deliveryState(): Promise<"on" | "off" | "no-secret" | null> {
  if (!secret()) return "no-secret";
  const cached = store.whatsappDelivery;
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.on ? "on" : "off";
  try {
    const data = await (await fetch(api(`${WABA_ID}/subscribed_apps`), { headers: auth(), cache: "no-store", signal: AbortSignal.timeout(20_000) })).json();
    if (!Array.isArray(data.data)) return null;
    const on = data.data.some((a: any) => a.whatsapp_business_api_data?.id === APP_ID);
    store.whatsappDelivery = { at: Date.now(), on };
    return on ? "on" : "off";
  } catch {
    return null;
  }
}

/** Gives Meta our webhook address (Meta checks it straight away), then asks for this account's updates. Safe to repeat. */
export async function turnOnDelivery(siteUrl: string): Promise<void> {
  const key = secret();
  if (!key) throw new Error("Add WHATSAPP_APP_SECRET to the server's env file and restart first.");
  const callback = siteUrl + WEBHOOK_PATH;
  const appAuth = { Authorization: `Bearer ${APP_ID}|${key}` };
  const call = async (path: string, init: RequestInit) => {
    const data = await (await fetch(api(path), { ...init, cache: "no-store", signal: AbortSignal.timeout(30_000) })).json();
    if (data.error) throw new Error(`Meta said: ${data.error.error_user_msg || data.error.message}`);
    return data;
  };

  const current = await call(`${APP_ID}/subscriptions`, { headers: appAuth });
  const existing = (current.data ?? []).find((d: any) => d.object === "whatsapp_business_account");
  if (existing?.callback_url && existing.callback_url !== callback) throw new Error(`This Meta app already sends its updates to ${new URL(existing.callback_url).host}. Nothing was changed.`);

  const fields = new Set<string>(["messages", ...(existing?.fields ?? []).map((f: any) => f.name)]);
  await call(`${APP_ID}/subscriptions`, {
    method: "POST",
    headers: appAuth,
    body: new URLSearchParams({ object: "whatsapp_business_account", callback_url: callback, verify_token: verifyToken(key), fields: [...fields].join(",") }),
  });
  await call(`${WABA_ID}/subscribed_apps`, { method: "POST", headers: auth() });
  store.whatsappDelivery = undefined;
}
