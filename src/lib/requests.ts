/** Helpers for service requests (ServiceRequest rows). */

/** Phone numbers are compared by their last 7 digits, so "+960 790 0112", "7900112" and "960-7900112" all match. */
export function phoneKey(phone: string) {
  return phone.replace(/\D/g, "").slice(-7);
}

/** "SR-2026-0042" — counted per year, so numbers stay short enough to read out over the phone. */
export function requestReference(year: number, n: number) {
  return `SR-${year}-${String(n).padStart(4, "0")}`;
}

/** Comma-separated ids ("3,12,7") → [3, 12, 7]; anything else is dropped. */
export function parseIds(list: string) {
  return list
    .split(",")
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isInteger(n) && n > 0);
}

/** One item per line → list, blank lines dropped. */
export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
