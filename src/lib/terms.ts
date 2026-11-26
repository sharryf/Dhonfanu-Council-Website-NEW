/** Terms of office are stored as text; these keep the spelling consistent so members group correctly. */

export const termLabel = (start: number, end: number) => `${start} – ${end}`;

/** "2017-2021", "2017 — 2021" → "2017 – 2021". Anything else is returned trimmed. */
export function normalizeTerm(value: string): string {
  const m = value.trim().match(/^(\d{4})\s*[-–—]\s*(\d{4})$/);
  return m ? termLabel(Number(m[1]), Number(m[2])) : value.trim();
}

export const termStartYear = (label: string) => Number(label.match(/\d{4}/)?.[0] ?? 0);
