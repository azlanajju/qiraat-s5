// Finds registrations that may belong to the same person. Pure functions, no database access.

export type DuplicateReason = "videos" | "phone" | "name_dob" | "name";

export interface DuplicateVideo {
  id: number;
  createdAt: string;
  status: string;
  uploadedByAdmin: string | null;
  scoreCount: number;
}

export interface DuplicateStudent {
  id: number;
  fullName: string;
  phone: string;
  dateOfBirth: string; // YYYY-MM-DD
  city: string | null;
  state: string | null;
  createdAt: string;
  hasIdCard: boolean;
  videos: DuplicateVideo[];
}

export interface DuplicateGroup {
  key: string;
  reasons: DuplicateReason[];
  students: DuplicateStudent[];
}

const REASON_ORDER: DuplicateReason[] = ["videos", "phone", "name_dob", "name"];

/** Last 10 digits, so 6361557581, 06361557581, 916361557581 and +91 63615 57581 all match. */
export function phoneKey(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
}

/** Keys that ignore capitals, dots, spacing and word order ("Azlan Muhammad" = "muhammad azlan" = "MuhammadAzlan"). */
export function nameKeys(name: string): string[] {
  const words = name.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  if (words.length === 0) return [];
  return [...new Set([words.join(""), [...words].sort().join("")])];
}

export function findDuplicateGroups(students: DuplicateStudent[]): DuplicateGroup[] {
  const parent = students.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const matches: { index: number; reason: DuplicateReason }[] = [];

  const buckets = new Map<string, number[]>();
  const add = (key: string, i: number) => {
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  };
  students.forEach((s, i) => {
    const phone = phoneKey(s.phone);
    if (phone) add(`phone:${phone}`, i);
    for (const key of nameKeys(s.fullName)) add(`name:${key}`, i);
    if (s.videos.length > 1) matches.push({ index: i, reason: "videos" });
  });

  for (const [key, members] of buckets) {
    if (members.length < 2) continue;
    for (const i of members) parent[find(i)] = find(members[0]);
    if (key.startsWith("phone:")) {
      matches.push({ index: members[0], reason: "phone" });
    } else {
      const dobs = members.map((i) => students[i].dateOfBirth);
      const sameDob = new Set(dobs).size < dobs.length;
      matches.push({ index: members[0], reason: sameDob ? "name_dob" : "name" });
    }
  }

  const groups = new Map<number, { reasons: Set<DuplicateReason>; students: DuplicateStudent[] }>();
  for (const { index, reason } of matches) {
    const root = find(index);
    const group = groups.get(root) ?? { reasons: new Set<DuplicateReason>(), students: [] };
    group.reasons.add(reason);
    groups.set(root, group);
  }
  students.forEach((s, i) => groups.get(find(i))?.students.push(s));

  const rank = (g: DuplicateGroup) => REASON_ORDER.indexOf(g.reasons[0]);
  return [...groups.values()]
    .map((g) => {
      const list = g.students.sort((a, b) => a.id - b.id);
      return { key: list.map((s) => s.id).join("-"), reasons: REASON_ORDER.filter((r) => g.reasons.has(r)), students: list };
    })
    .sort((a, b) => rank(a) - rank(b) || a.students[0].id - b.students[0].id);
}
