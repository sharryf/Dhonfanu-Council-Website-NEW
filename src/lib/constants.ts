// Shared option lists. Labels for the public site live in src/lib/i18n.ts;
// the English labels here are used by the admin dashboard.

export const ANNOUNCEMENT_CATEGORIES = ["NOTICE", "TENDER", "JOB"] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];
export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  NOTICE: "General notice",
  TENDER: "Tender / Bid",
  JOB: "Job vacancy",
};

export const MEMBER_GROUPS = ["COUNCIL", "WDC", "ADMIN", "PAST", "PAST_WDC"] as const;
export type MemberGroup = (typeof MEMBER_GROUPS)[number];
export const MEMBER_GROUP_LABELS: Record<MemberGroup, string> = {
  COUNCIL: "Council (current term)",
  PAST: "Past councillors (previous terms)",
  PAST_WDC: "Past WDC members (previous terms)",
  WDC: "Women's Development Committee",
  ADMIN: "Secretariat / Administration",
};

export const DOCUMENT_CATEGORIES = ["FORM", "REGULATION", "POLICY", "BUDGET", "PLAN", "REPORT", "OTHER"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
/** How many pinned documents the "Popular forms" strip on Downloads shows. */
export const MAX_PINNED_DOCUMENTS = 3;
export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  FORM: "Forms",
  REGULATION: "Regulations",
  POLICY: "Policies",
  BUDGET: "Budget",
  PLAN: "Plans",
  REPORT: "Reports",
  OTHER: "Others",
};

/** Contact form messages. Service requests have their own table and pages (ServiceRequest). */
export const SUBMISSION_STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];
export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = { NEW: "New", IN_PROGRESS: "In progress", RESOLVED: "Resolved" };
/** An unresolved message older than this many days is flagged as waiting too long in the Citizen inbox. */
export const SUBMISSION_WAITING_DAYS = 7;
export const SUBMISSION_TYPES = ["INQUIRY", "COMPLAINT", "FEEDBACK"] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];
export const SUBMISSION_TYPE_LABELS: Record<SubmissionType, string> = {
  INQUIRY: "Inquiry",
  COMPLAINT: "Complaint",
  FEEDBACK: "Feedback",
};

/** Where a service request is, in order. REJECTED is the other way a request can end. */
/** Completed or rejected requests are deleted this many months after they were closed (see prisma/purge-requests.ts). */
export const REQUEST_RETENTION_MONTHS = 12;
export const REQUEST_STATUSES =["NEW", "IN_PROGRESS", "COMPLETED", "REJECTED"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
};

/**
 * Editable text blocks (PageContent rows). A block has a single image, a slideshow of photos (PagePhoto rows), or neither.
 */
export const PAGE_KEYS = [
  { key: "about.intro", label: "About Dhonfanu — introduction", hasImage: false, hasPhotos: true },
  { key: "about.history", label: "About Dhonfanu — history & community", hasImage: false, hasPhotos: true },
  { key: "about.hanifaru", label: "About Dhonfanu — Hanifaru Bay & Biosphere Reserve", hasImage: true, hasPhotos: false },
  { key: "council.mission", label: "The Council — mission", hasImage: false, hasPhotos: false },
  { key: "council.vision", label: "The Council — vision", hasImage: false, hasPhotos: false },
  { key: "services.intro", label: "E-Services — introduction", hasImage: false, hasPhotos: false },
] as const;

/** Blocks that show a photo slideshow. */
export const PHOTO_KEYS: readonly string[] = PAGE_KEYS.filter((p) => p.hasPhotos).map((p) => p.key);
/** Most photos one slideshow can hold. */
export const MAX_PAGE_PHOTOS = 12;

export function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}
