// Season 5 settings — edit this file when registration dates are announced.

export const SEASON = {
  number: 5,
  name: "Qiraat Competition Season-5",
  finaleDate: "Saturday, 16th January 2027",
  finaleDateShort: "16th Jan 2027",
  finaleAt: new Date("2027-01-16T00:00:00+05:30"), // used by the countdown
  venue: "Town Hall, Mangalore",
  venueFull: "Town Hall, Mangalore, Karnataka, India",
  phone: "9187415100",
  instagram: "dr.abdulshakeelcharitabletrust",
  facebook: "dr.abdulshakeelcharitabletrust",
  prizes: { first: "1,11,111", second: "55,555", third: "33,333", total: "2,00,000" },

  // Registration opens automatically at the start time and closes at the deadline.
  registrationStart: new Date("2026-12-10T00:00:00+05:30"), // 10 Dec 2026, midnight IST
  registrationStartLabel: "10th December 2026",
  registrationStartShort: "10 Dec",
  // Last day is 26 Dec 2026; registration closes at midnight IST at the END of that day.
  registrationDeadline: new Date("2026-12-27T00:00:00+05:30"),
  registrationDeadlineLabel: "December 26, 2026 at 11:59 PM IST",
  registrationEndLabel: "26th December 2026",
  registrationPeriodLabel: "10 – 26 December 2026",

  // Shown in the notice on the home page once registration has closed.
  finalistCount: 50,
  finalistsAnnouncedLabel: "5th January 2027",

  // Age 10–16 on the day of the finale: already 10 (a birthday that day counts) and not yet 17.
  dobLatest: "2017-01-16", // born on or before this date
  dobEarliest: "2010-01-17", // born on or after this date
  ageRuleText: "You must be 10 years old on or before January 16, 2027 and not turn 17 on or before that day.",
} as const;

export function isValidDob(date: string): boolean {
  const d = new Date(date);
  return d <= new Date(SEASON.dobLatest) && d >= new Date(SEASON.dobEarliest);
}

/** Local demo mode: registration forced open and countdown timers hidden (.env.local). */
export const DEMO_MODE = process.env.NEXT_PUBLIC_REGISTRATION_FORCE_OPEN === "true";

export type RegistrationStatus = "upcoming" | "open" | "closed";

export function registrationStatus(now: Date = new Date()): RegistrationStatus {
  // Local demo override: set NEXT_PUBLIC_REGISTRATION_FORCE_OPEN=true in .env.local (never in production).
  if (DEMO_MODE) return "open";
  if (now < SEASON.registrationStart) return "upcoming";
  if (now >= SEASON.registrationDeadline) return "closed";
  return "open";
}

/** Registration period text, or "Closed" after the deadline. */
export function registrationLabel(status: RegistrationStatus = registrationStatus()): string {
  if (status === "closed") return "Closed";
  return SEASON.registrationPeriodLabel;
}
