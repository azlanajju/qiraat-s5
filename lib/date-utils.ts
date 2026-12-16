/** Everything in the admin and judge panels is shown in IST (GMT+5:30), whatever the viewer's device is set to. */
export const IST_TIME_ZONE = "Asia/Kolkata";

/** 10/12/2026 */
export function formatIstDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-GB", { timeZone: IST_TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" });
}

/** 04:35 pm */
export function formatIstTime(date: string | Date): string {
  return new Date(date).toLocaleTimeString("en-IN", { timeZone: IST_TIME_ZONE, hour: "2-digit", minute: "2-digit" });
}

/** 10/12/2026, 04:35 pm */
export function formatIstDateTime(date: string | Date): string {
  return `${formatIstDate(date)}, ${formatIstTime(date)}`;
}

/** Dec 10 (for charts) */
export function formatIstShort(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-US", { timeZone: IST_TIME_ZONE, month: "short", day: "numeric" });
}

/** Dec 10, 2026 */
export function formatIstLong(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-US", { timeZone: IST_TIME_ZONE, year: "numeric", month: "short", day: "numeric" });
}

/** Today's date in IST as YYYY-MM-DD (e.g. for export file names). */
export function istToday(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * Format date consistently for server and client to avoid hydration mismatches
 */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  
  // Use a consistent format that doesn't depend on locale
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  
  return `${year}-${month}-${day}`;
}

/**
 * Format date and time consistently
 */
export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/**
 * Format date for chart display (short format)
 */
export function formatDateShort(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = monthNames[d.getMonth()];
  const day = d.getDate();
  
  return `${month} ${day}`;
}

