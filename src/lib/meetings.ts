/** Shared types and helpers for council meetings and their recorded votes. */

export const MEETING_TYPES = ["REGULAR", "EMERGENCY"] as const;
export const ATTENDANCE = ["PRESENT", "ABSENT", "LEAVE"] as const;
export const RESULTS = ["PASSED", "REJECTED", "DEFERRED"] as const;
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

export function countVotes(votes: Vote[]) {
  const c = { FOR: 0, AGAINST: 0 };
  for (const v of votes) if (v === "FOR" || v === "AGAINST") c[v] += 1;
  return c;
}
