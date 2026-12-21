// Where registrations come from: the "How did you hear about us?" answer, and the ?src= tag on links
// (for example ?src=ad_kl on the Kerala Facebook ad). Safe to use in the browser.

export const HEARD_FROM = [
  { value: "ad", label: "Facebook / Instagram ad" },
  { value: "social", label: "Facebook / Instagram post or page" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "school", label: "School / Madrasa" },
  { value: "friend", label: "Friend / Family" },
  { value: "previous", label: "Took part in an earlier season" },
  { value: "other", label: "Other" },
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number]["value"];
export const isHeardFrom = (v: unknown): v is HeardFrom => HEARD_FROM.some((o) => o.value === v);
export const heardFromLabel = (v: string | null) => HEARD_FROM.find((o) => o.value === v)?.label ?? "Not answered";

/** A link tag like "ad_kl": lower-case letters, digits, "_" and "-" only. Anything else is ignored. */
export function cleanSrc(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9_-]{1,40}$/.test(v) ? v : null;
}

const STATES: Record<string, string> = {
  kl: "Kerala", ka: "Karnataka", tn: "Tamil Nadu", ap: "Andhra Pradesh", ts: "Telangana", tg: "Telangana", mh: "Maharashtra", ga: "Goa",
  gj: "Gujarat", dl: "Delhi", up: "Uttar Pradesh", wb: "West Bengal", br: "Bihar", rj: "Rajasthan", mp: "Madhya Pradesh", jk: "Jammu & Kashmir",
  as: "Assam", hr: "Haryana", pb: "Punjab", or: "Odisha", od: "Odisha", jh: "Jharkhand", ct: "Chhattisgarh", cg: "Chhattisgarh", in: "All India",
};
/** "ad_kl" → "Ad · Kerala". Unknown tags are shown as they are. */
export function srcLabel(src: string | null): string {
  if (!src) return "No tag (direct)";
  const [kind, code] = src.split(/[_-]/);
  const place = code && STATES[code];
  const name = kind === "ad" ? "Ad" : kind === "wa" ? "WhatsApp" : kind;
  return place ? `${name} · ${place}` : src;
}

const KEY = "qs5_src";
const KEEP_DAYS = 30;
/** The src tag of this visit: from the address if present (and remembered), otherwise the one remembered from an
 *  earlier visit in the last 30 days, so it survives reloads, form errors and going back to the home page. */
export function currentSrc(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const fromUrl = cleanSrc(new URLSearchParams(window.location.search).get("src"));
    if (fromUrl) {
      localStorage.setItem(KEY, JSON.stringify({ src: fromUrl, at: Date.now() }));
      return fromUrl;
    }
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && Date.now() - saved.at < KEEP_DAYS * 86400_000) return cleanSrc(saved.src);
  } catch {
    // Private browsing or blocked storage: just use the address.
  }
  return null;
}
