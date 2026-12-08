import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { allows, isRole, resolveRights, type Access, type Area, type Rights, type Role } from "./roles";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession, type SessionPayload } from "./session";

function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

export async function createSession(payload: SessionPayload) {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export type AdminSession = SessionPayload & { role: Role; name: string; rights: Rights };

/**
 * The signed-in user, read fresh from the database so that a disabled account or a changed role
 * takes effect at once (the cookie only proves who they are). Null when signed out or disabled.
 */
export async function getAdmin(): Promise<AdminSession | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.adminUser.findUnique({ where: { id: session.uid } });
  if (!user || !user.active) return null;
  const role = isRole(user.role) ? user.role : "VIEWER";
  const saved = role === "ADMIN" ? [] : await prisma.rolePermission.findMany({ where: { role } });
  return { uid: user.id, username: user.username, name: user.name, role, rights: resolveRights(role, saved) };
}

/**
 * Use at the top of every admin server action and page that needs a check.
 * Pass the area the work belongs to; actions change data, so they ask for "write" (the default).
 */
export async function requireAdmin(area?: Area, access: Access = "write"): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login?expired=1");
  if (area && !allows(admin.rights, area, access)) redirect("/admin?denied=1");
  return admin;
}

// --- tiny in-memory rate limiter (per process) -------------------------------
const buckets = new Map<string, { count: number; resetAt: number }>();

/** Returns true when the caller is still within the limit. */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}
