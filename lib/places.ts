// The State list on the registration form, and tidying of place names before they are saved.

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];
export const OUTSIDE_INDIA = ["Bahrain", "Kuwait", "Oman", "Qatar", "Saudi Arabia", "United Arab Emirates", "Other country"];

const byLowerCase = new Map([...INDIAN_STATES, ...OUTSIDE_INDIA].map((s) => [s.toLowerCase(), s]));

/** Removes extra spaces and invisible direction marks; null when nothing is left. */
export function cleanPlace(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  return raw.replace(/[\u200E\u200F]/g, "").replace(/\s+/g, " ").trim() || null;
}

/** The list's own spelling when it matches. Anything else is kept, so a form opened before the list existed still works. */
export function cleanState(raw: unknown): string | null {
  const v = cleanPlace(raw);
  return v && (byLowerCase.get(v.toLowerCase()) ?? v);
}
