/** Shared types and helpers for council meetings and their recorded votes. */

export const MEETING_TYPES = ["REGULAR", "EMERGENCY"] as const;
export const ATTENDANCE = ["PRESENT", "ABSENT", "LEAVE"] as const;
export const RESULTS = ["PASSED", "REJECTED"] as const;
export const VOTES = ["FOR", "AGAINST"] as const;

export type AttendanceStatus = (typeof ATTENDANCE)[number];
export type Vote = (typeof VOTES)[number] | "";
export type Attendee = { nameEn: string; nameDv: string; status: AttendanceStatus };

function parseArray(json: string): unknown[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export const parseAttendance = (json: string) => parseArray(json) as Attendee[];
export const parseVotes = (json: string) => parseArray(json) as Vote[];

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** "5th term" / "5 ވަނަ ދައުރު" */
export function termName(term: number, locale: "en" | "dv"): string {
  return locale === "dv" ? `${term} ވަނަ ދައުރު` : `${ordinal(term)} term`;
}

type Named = { term: number; number: number; type: string; title?: string };

/**
 * The meeting's name. A custom name wins; otherwise it is built from term, number and type, e.g.
 * ކައުންސިލްގެ 5 ވަނަ ދައުރުގެ 26 ވަނަ އާއްމު ބައްދަލުވުން
 */
export function meetingName(m: Named, locale: "en" | "dv"): string {
  if (m.title?.trim()) return m.title.trim();
  const emergency = m.type === "EMERGENCY";
  if (locale === "dv") {
    const kind = emergency ? "ކުއްލި ބައްދަލުވުން" : "އާއްމު ބައްދަލުވުން";
    return m.term > 0 ? `ކައުންސިލްގެ ${m.term} ވަނަ ދައުރުގެ ${m.number} ވަނަ ${kind}` : `${m.number} ވަނަ ${kind}`;
  }
  const kind = emergency ? "Emergency" : "Regular";
  const meeting = `${ordinal(m.number)} ${kind} Meeting`;
  return m.term > 0 ? `${meeting} of the Council's ${ordinal(m.term)} Term` : meeting;
}

export function countVotes(votes: Vote[]) {
  const c = { FOR: 0, AGAINST: 0 };
  for (const v of votes) if (v === "FOR" || v === "AGAINST") c[v] += 1;
  return c;
}
