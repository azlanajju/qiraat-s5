// Institutions to invite (admin portal -> Institutions). Safe to use in the browser.
export const STATUSES = { new: "Not contacted", emailed: "Emailed", replied: "Replied", do_not_contact: "Do not contact" } as const;
export type InstitutionStatus = keyof typeof STATUSES;
export const isStatus = (v: unknown): v is InstitutionStatus => typeof v === "string" && Object.hasOwn(STATUSES, v);

export interface Institution {
  id: number;
  name: string;
  type: string | null;
  state: string | null;
  email: string;
  source_url: string | null;
  status: InstitutionStatus;
  notes: string | null;
  email_error: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
export const isEmail = (v: string) => v.length <= 190 && EMAIL.test(v);

/** Splits CSV (or text pasted from Excel) into rows of cells. Quoted cells may contain commas and line breaks. */
export function parseCsv(text: string): string[][] {
  const separator = text.split("\n", 1)[0].includes("\t") ? "\t" : ",";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (text[i + 1] === '"') row[row.length - 1] += text[++i];
      else quoted = false;
    } else if (c === '"' && !row[row.length - 1].trim()) {
      row[row.length - 1] = "";
      quoted = true;
    } else if (c === separator) row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

type NewInstitution = Pick<Institution, "name" | "type" | "state" | "email" | "source_url">;

/** With a heading row the columns may be in any order; without one, each line is "name, email". */
export function parseInstitutions(text: string): { institutions: NewInstitution[]; invalid: string[] } {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  const head = rows[0]?.map((h) => h.toLowerCase()) ?? [];
  const hasHead = head.includes("email");
  const column = (...names: string[]) => (hasHead ? head.findIndex((h) => names.includes(h)) : -1);
  const [nameAt, typeAt, stateAt, sourceAt] = [column("institution", "name"), column("type"), column("state"), column("found on", "source")];
  const found = new Map<string, NewInstitution>();
  const invalid: string[] = [];
  for (const row of hasHead ? rows.slice(1) : rows) {
    const emailAt = hasHead ? head.indexOf("email") : row.findIndex((c) => EMAIL.test(c.toLowerCase()));
    const email = row[emailAt]?.toLowerCase() ?? "";
    const name = (nameAt >= 0 ? row[nameAt] : row.find((c, i) => i !== emailAt && c)) ?? "";
    if (!isEmail(email) || !name) {
      invalid.push(row.join(", ").slice(0, 80));
      continue;
    }
    const cell = (at: number, max: number) => row[at]?.slice(0, max) || null;
    const source = cell(sourceAt, 500);
    if (!found.has(email)) found.set(email, { name: name.slice(0, 255), type: cell(typeAt, 100), state: cell(stateAt, 100), email, source_url: source && /^https?:\/\//i.test(source) ? source : null });
  }
  return { institutions: [...found.values()], invalid };
}
