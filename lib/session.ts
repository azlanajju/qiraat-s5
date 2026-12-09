// Signed login cookies for the admin and judge portals.
// Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature).
// Uses Web Crypto so it works in route handlers and in proxy.ts.

export const ADMIN_COOKIE = "admin_session";
export const JUDGE_COOKIE = "judge_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 62; // 62 days (~2 months)

/** Headers set by proxy.ts after it has checked the cookie. Never trust them from the browser. */
export const SESSION_ROLE_HEADER = "x-session-role";
export const SESSION_ID_HEADER = "x-session-id";

export type SessionRole = "admin" | "judge";
export interface SessionPayload {
  role: SessionRole;
  id: number;
  name: string;
  exp: number; // unix seconds
}

const encoder = new TextEncoder();
const DEV_FALLBACK_SECRET = "dev-only-insecure-session-secret-change-me";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (at least 32 characters) in production");
  }
  return DEV_FALLBACK_SECRET;
}

let keyPromise: Promise<CryptoKey> | null = null;
function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = crypto.subtle.importKey("raw", encoder.encode(getSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  }
  return keyPromise;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function createSessionToken(role: SessionRole, id: number, name: string): Promise<string> {
  const payload: SessionPayload = { role, id, name, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(body)));
  return `${body}.${toBase64Url(sig)}`;
}

/** Returns the payload if the token is genuine, unexpired and for the expected role; otherwise null. */
export async function readSessionToken(token: string | undefined | null, role: SessionRole): Promise<SessionPayload | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await getKey(), fromBase64Url(sig), encoder.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as SessionPayload;
    if (payload.role !== role || typeof payload.id !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(secure: boolean) {
  return { httpOnly: true, secure, sameSite: "lax" as const, maxAge: SESSION_MAX_AGE, path: "/" };
}
