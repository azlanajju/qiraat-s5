// The marks every video gets, and how they become one result. Safe to use in the browser.

export const SCORE_TYPES = ["A", "B", "C"] as const;
export type ScoreType = (typeof SCORE_TYPES)[number];
export const isScoreType = (v: unknown): v is ScoreType => SCORE_TYPES.includes(v as ScoreType);

/** The marks a judge gives: their one type, or all of them when no type is set. */
export const typesFor = (scoreType: ScoreType | null | undefined): readonly ScoreType[] => (scoreType ? [scoreType] : SCORE_TYPES);

/** One entry per score type, e.g. byType((t) => ...) → { A: ..., B: ..., C: ... } */
export const byType = <T>(make: (type: ScoreType) => T) => Object.fromEntries(SCORE_TYPES.map((t) => [t, make(t)])) as Record<ScoreType, T>;

/** The exact average of the marks given so far, or null when there are none. The database sends marks as text. */
export function exactAverage(marks: (number | string | null | undefined)[]): number | null {
  const given = marks.filter((m) => m !== null && m !== undefined).map(Number);
  // Added up in hundredths, so equal totals are always exactly equal.
  return given.length ? given.reduce((sum, m) => sum + Math.round(m * 100), 0) / given.length / 100 : null;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const SCORE_STYLE: Record<ScoreType, { pill: string; box: string; line: string }> = {
  A: { pill: "bg-blue-100 text-blue-800", box: "bg-blue-50 border-blue-200", line: "border-blue-200" },
  B: { pill: "bg-purple-100 text-purple-800", box: "bg-purple-50 border-purple-200", line: "border-purple-200" },
  C: { pill: "bg-teal-100 text-teal-800", box: "bg-teal-50 border-teal-200", line: "border-teal-200" },
};
