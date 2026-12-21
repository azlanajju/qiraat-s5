// Children who took part in earlier seasons, imported from last year's list, and matching them to this year's registrations.
import { getPool } from "@/lib/db";
import { parseCsv } from "@/lib/institutions";
import { normalisePhone } from "@/lib/phone";

export interface PreviousRecord {
  season: number;
  oldId: number;
  name: string;
  dob: string | null; // YYYY-MM-DD
  city: string | null;
}
/** sure: the same child. Otherwise only the phone number is the same, so it may be a brother or sister. */
export interface PreviousMatch {
  sure: boolean;
  reason: string;
  records: PreviousRecord[];
}

let ready: Promise<unknown> | null = null;
export function ensurePreviousTable() {
  ready ??= getPool()
    .query(
      `CREATE TABLE IF NOT EXISTS previous_participants (
        id INT AUTO_INCREMENT PRIMARY KEY,
        season TINYINT NOT NULL,
        old_id INT NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        phone_key VARCHAR(20) NULL,
        date_of_birth DATE NULL,
        city VARCHAR(255) NULL,
        state VARCHAR(255) NULL,
        UNIQUE KEY season_old_id (season, old_id),
        KEY phone_key (phone_key),
        KEY date_of_birth (date_of_birth)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    )
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

// Words too common to tell two children apart.
const COMMON = new Set("md mohd mohammed mohammad muhammad muhammed mohamed mohamad muhamed mhd syed sayed sayyid shaik shaikh sheikh abdul abdu bin binth bint ibn fathima fatima ahmed ahmad".split(" "));
const words = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !COMMON.has(w));
const compact = (name: string) => name.toLowerCase().replace(/[^a-z]/g, "");

/** Same first name, allowing small spelling differences: "Muhammed Misbah" and "Md Misba" match. Brothers and sisters often
 *  share the father's name at the end, so "Md Imran" and "Fathima Masha Imran" don't. */
export function similarNames(a: string, b: string): boolean {
  if (compact(a) && compact(a) === compact(b)) return true;
  const [x] = words(a);
  const [y] = words(b);
  if (!x || !y) return false;
  return x === y || (x.length >= 5 && y.length >= 5 && x.slice(0, 5) === y.slice(0, 5));
}

const COLUMNS = { id: ["id", "student id", "student_id"], name: ["full_name", "full name", "name"], phone: ["phone", "phone number", "mobile"], dob: ["date_of_birth", "date of birth", "dob"], city: ["city"], state: ["state"] };

/** Reads last year's export: a CSV with a header row containing at least id, full name, phone and date of birth. */
export function parsePreviousList(text: string) {
  const [header, ...lines] = parseCsv(text.replace(/^﻿/, ""));
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, (header ?? []).findIndex((h) => names.includes(h.trim().toLowerCase()))])) as Record<keyof typeof COLUMNS, number>;
  if (at.id < 0 || at.name < 0 || (at.phone < 0 && at.dob < 0)) return { error: "The first line must name the columns, including id, full_name, phone and date_of_birth." as const };
  const rows: (string | number | null)[][] = [];
  const invalid: string[] = [];
  for (const cells of lines) {
    if (!cells.some((c) => c.trim())) continue;
    const id = Number(String(cells[at.id] ?? "").replace(/^S-?/i, ""));
    const name = (cells[at.name] ?? "").trim().slice(0, 255);
    const dob = at.dob >= 0 && /^\d{4}-\d{2}-\d{2}$/.test((cells[at.dob] ?? "").trim()) ? cells[at.dob].trim() : null;
    const phone = at.phone >= 0 ? normalisePhone(cells[at.phone] ?? "") : null;
    if (!Number.isInteger(id) || id <= 0 || !name || (!phone && !dob)) {
      invalid.push(cells.join(", ").slice(0, 120));
      continue;
    }
    const text = (i: number) => (i >= 0 && cells[i]?.trim() ? cells[i].trim().slice(0, 255) : null);
    rows.push([id, name, phone, dob, text(at.city), text(at.state)]);
  }
  return { rows, invalid };
}

/** Matches for this year's students, by student id. Students without a match are left out. */
export async function findPreviousMatches(students: { id: number; full_name: string; phone: string; dob_key: string | null }[]): Promise<Map<number, PreviousMatch>> {
  const result = new Map<number, PreviousMatch>();
  if (!students.length) return result;
  await ensurePreviousTable();
  const phones = [...new Set(students.map((s) => normalisePhone(s.phone ?? "")).filter(Boolean))] as string[];
  const dobs = [...new Set(students.map((s) => s.dob_key).filter(Boolean))] as string[];
  if (!phones.length && !dobs.length) return result;
  const [rows] = (await getPool().query(
    `SELECT season, old_id, full_name, phone_key, DATE_FORMAT(date_of_birth, '%Y-%m-%d') AS dob, city FROM previous_participants
     WHERE ${phones.length ? "phone_key IN (?)" : "FALSE"} OR ${dobs.length ? "date_of_birth IN (?)" : "FALSE"} ORDER BY season DESC, old_id`,
    [...(phones.length ? [phones] : []), ...(dobs.length ? [dobs] : [])]
  )) as any[];

  for (const s of students) {
    const phone = normalisePhone(s.phone ?? "");
    const record = (r: any): PreviousRecord => ({ season: r.season, oldId: r.old_id, name: r.full_name, dob: r.dob, city: r.city });
    const samePhone = rows.filter((r: any) => phone && r.phone_key === phone);
    const sure = rows.filter(
      (r: any) =>
        (phone && r.phone_key === phone && ((s.dob_key && r.dob === s.dob_key) || similarNames(s.full_name, r.full_name))) ||
        (s.dob_key && r.dob === s.dob_key && similarNames(s.full_name, r.full_name))
    );
    if (sure.length) {
      const r = sure[0];
      const reason = phone && r.phone_key === phone ? (s.dob_key && r.dob === s.dob_key ? "Same phone number and date of birth" : "Same phone number and a similar name") : "Same name and date of birth";
      result.set(s.id, { sure: true, reason, records: sure.map(record) });
    } else if (samePhone.length) {
      result.set(s.id, { sure: false, reason: "Same phone number, but a different name and date of birth. It may be a brother or sister", records: samePhone.map(record) });
    }
  }
  return result;
}
