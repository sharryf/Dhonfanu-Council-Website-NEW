// Staff roles and what each may do. Pure data and helpers, so it is safe to use anywhere (server, client, middleware).

/**
 * The parts of the admin a role can be given:
 *  - inbox:   service requests and citizen messages
 *  - content: announcements, news, meetings and decisions, downloads
 *  - people:  council / WDC / staff profiles and the island profile
 *  - setup:   site settings, E-Services and users. Administrators only; it cannot be handed to another role.
 */
export type Area = "inbox" | "content" | "people" | "setup";
export type Access = "view" | "write";
export type Level = "none" | "view" | "write";
export type Rights = Record<Area, Level>;

/** The areas an administrator may hand to other roles. */
export const SHAREABLE_AREAS = ["inbox", "content", "people"] as const;
export type ShareableArea = (typeof SHAREABLE_AREAS)[number];

export const AREA_LABELS: Record<ShareableArea, { title: string; detail: string }> = {
  inbox: { title: "Inbox", detail: "Service requests and citizen messages" },
  content: { title: "Content", detail: "Announcements, news, meetings and decisions, downloads" },
  people: { title: "People & place", detail: "Council, WDC and staff profiles, island profile" },
};

export const LEVELS: Level[] = ["none", "view", "write"];
export const LEVEL_LABELS: Record<Level, string> = { none: "No access", view: "View only", write: "View and edit" };

export const ROLES = ["ADMIN", "EDITOR", "OFFICER", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  EDITOR: "Editor",
  OFFICER: "Service officer",
  VIEWER: "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: "Everything, including users, role permissions, site settings and E-Services. Always has full access.",
  EDITOR: "Writes and publishes announcements, news, meetings and downloads.",
  OFFICER: "Handles service requests and the citizen inbox. Can read the public content.",
  VIEWER: "Read-only access to the inbox and the public content.",
};

const NONE: Rights = { inbox: "none", content: "none", people: "none", setup: "none" };
const FULL: Rights = { inbox: "write", content: "write", people: "write", setup: "write" };

/** What each role gets until an administrator changes it. The administrator row is fixed. */
export const DEFAULT_RIGHTS: Record<Role, Rights> = {
  ADMIN: FULL,
  EDITOR: { ...NONE, content: "write" },
  OFFICER: { ...NONE, inbox: "write", content: "view", people: "view" },
  VIEWER: { ...NONE, inbox: "view", content: "view", people: "view" },
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function isLevel(value: string): value is Level {
  return (LEVELS as readonly string[]).includes(value);
}

export function isShareableArea(value: string): value is ShareableArea {
  return (SHAREABLE_AREAS as readonly string[]).includes(value);
}

/** The defaults for a role with any saved changes applied. Administrators and the setup area can never be changed. */
export function resolveRights(role: string, saved: { area: string; level: string }[] = []): Rights {
  if (!isRole(role)) return NONE;
  if (role === "ADMIN") return FULL;
  const rights = { ...DEFAULT_RIGHTS[role] };
  for (const row of saved) if (isShareableArea(row.area) && isLevel(row.level)) rights[row.area] = row.level;
  rights.setup = "none";
  return rights;
}

/** Whether these rights allow the work. "write" implies "view". */
export function allows(rights: Rights, area: Area, access: Access = "view"): boolean {
  const have = rights[area];
  return have === "write" || (have === "view" && access === "view");
}

/**
 * Whether opening this page needs edit rights. List pages only need "view"; the add and edit pages under them,
 * and the island profile (which is one big edit page), need "write".
 */
export function accessForPath(pathname: string): Access {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["admin", "news", "5"]
  if (parts[1] === "print") return "view";
  if (parts[1] === "island" || parts[1] === "ticker") return "write";
  return parts.length > 2 ? "write" : "view";
}

/** Which area an admin page belongs to, by its address. Pages not listed (dashboard, account, search) are open to every signed-in user. */
export function areaForPath(pathname: string): Area | null {
  const p = pathname.replace(/\/+$/, "");
  if (/^\/admin\/(requests|submissions|print\/request)(\/|$)/.test(p)) return "inbox";
  if (/^\/admin\/(announcements|news|decisions|documents|ticker|print)(\/|$)/.test(p)) return "content";
  if (/^\/admin\/(members|island)(\/|$)/.test(p)) return "people";
  if (/^\/admin\/(services|settings|users)(\/|$)/.test(p)) return "setup";
  return null;
}
