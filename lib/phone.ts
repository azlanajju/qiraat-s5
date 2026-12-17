// Turns typed phone numbers into full international numbers for WhatsApp. Safe to use in the browser.

// Gulf countries and the UK: country code, then what a mobile number looks like there.
const FOREIGN = [/^971(5\d{8})$/, /^966(5\d{8})$/, /^974([3-7]\d{7})$/, /^965([4-69]\d{7})$/, /^973([36]\d{7})$/, /^968([79]\d{7})$/, /^44(7\d{9})$/];

/** Full number without "+", e.g. 919876543210, or null when it cannot be read with certainty. */
export function normalisePhone(raw: string): string | null {
  if (/[a-z]/i.test(raw)) return null;
  let d = raw.replace(/\D/g, "").replace(/^00/, "");
  if (/^0[6-9]\d{9}$/.test(d)) d = d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) return `91${d}`;
  if (/^910?[6-9]\d{9}$/.test(d)) return `91${d.slice(-10)}`;
  d = d.replace(/^(971|966)0/, "$1");
  return FOREIGN.some((re) => re.test(d)) ? d : null;
}

/** Splits typed numbers (one per line, or separated by commas or semicolons). Repeats are dropped. */
export function parsePhoneList(text: string): { phones: string[]; invalid: string[] } {
  const phones = new Set<string>();
  const invalid: string[] = [];
  for (const part of text.split(/[\n,;]+/)) {
    if (!part.trim()) continue;
    const phone = normalisePhone(part);
    if (phone) phones.add(phone);
    else invalid.push(part.trim());
  }
  return { phones: [...phones], invalid };
}

/** Reads pasted or CSV contacts: one person per line, as "phone" or "name, phone" in either order. */
export function parseContacts(text: string): { contacts: { phone: string; name: string | null }[]; invalid: string[] } {
  const contacts = new Map<string, { phone: string; name: string | null }>();
  const invalid: string[] = [];
  text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (!line.trim()) return;
      const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, "").trim());
      const at = cells.findIndex((c) => normalisePhone(c) !== null);
      if (at === -1) {
        if (i > 0 || /\d/.test(line)) invalid.push(line.trim().slice(0, 80)); // a first line without digits is a header
        return;
      }
      const phone = normalisePhone(cells[at])!;
      const name = cells.find((c, j) => j !== at && /\p{L}/u.test(c))?.slice(0, 255) ?? null;
      if (!contacts.has(phone)) contacts.set(phone, { phone, name });
    });
  return { contacts: [...contacts.values()], invalid };
}
