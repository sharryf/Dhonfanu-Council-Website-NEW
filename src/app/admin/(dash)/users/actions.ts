"use server";

import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";
import { ROLES, ROLE_LABELS, SHAREABLE_AREAS, isLevel, isRole } from "@/lib/roles";

const fail = (message: string): FormState => ({ ok: false, message });
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const idOf = (fd: FormData) => {
  const n = Number.parseInt(String(fd.get("id") ?? ""), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** A readable one-time password with no look-alike characters. */
function tempPassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(14);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

type Contact = { email: string; jobTitle: string; phone: string };

/** Reads and checks the contact fields shared by "add" and "edit". Returns an error message or the clean values. */
async function readContact(fd: FormData, ignoreId?: number, emailRequired = false): Promise<Contact | string> {
  const email = str(fd, "email", 120).toLowerCase();
  const jobTitle = str(fd, "jobTitle", 80);
  const phone = str(fd, "phone", 30);
  if (!email && emailRequired) return "Enter the person's email address.";
  if (email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "That email address does not look right.";
    const clash = await prisma.adminUser.findFirst({ where: { email, ...(ignoreId ? { id: { not: ignoreId } } : {}) } });
    if (clash) return `The email ${email} already belongs to another user (@${clash.username}).`;
  }
  if (phone && !/^[+\d][\d\s().-]{3,}$/.test(phone)) return "The phone number can only contain digits, spaces, + and dashes.";
  return { email, jobTitle, phone };
}

/** True when changing this person would leave the site with no active administrator. */
async function wouldLeaveNoAdmin(userId: number): Promise<boolean> {
  return (await prisma.adminUser.count({ where: { role: "ADMIN", active: true, id: { not: userId } } })) === 0;
}

export async function createUser(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  const username = str(fd, "username", 32).toLowerCase();
  const name = str(fd, "name", 80);
  const role = str(fd, "role", 20);
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) {
    return fail("The username must be 3 to 32 characters: lower-case letters, numbers, dots, dashes or underscores.");
  }
  if (!name) return fail("Enter the person's name.");
  if (!isRole(role)) return fail("Choose a role.");
  if (await prisma.adminUser.findUnique({ where: { username } })) return fail(`The username "${username}" is already taken.`);
  const contact = await readContact(fd, undefined, true);
  if (typeof contact === "string") return fail(contact);

  const password = tempPassword();
  await prisma.adminUser.create({ data: { username, name, role, ...contact, passwordHash: await bcrypt.hash(password, 12) } });
  revalidatePath("/admin/users");
  return {
    ok: true,
    message: `Added ${name} as ${ROLE_LABELS[role]}. Temporary password: ${password}  (shown once: give it to them privately and ask them to change it under My account).`,
  };
}

export async function updateUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin("setup");
  const id = idOf(fd);
  const user = id ? await prisma.adminUser.findUnique({ where: { id } }) : null;
  if (!user) return fail("This user no longer exists.");

  const name = str(fd, "name", 80);
  const role = str(fd, "role", 20);
  const active = fd.get("active") === "on";
  if (!name) return fail("Enter the person's name.");
  if (!isRole(role)) return fail("Choose a role.");

  const contact = await readContact(fd, user.id);
  if (typeof contact === "string") return fail(contact);

  if (user.id === me.uid && (role !== user.role || !active)) {
    return fail("You cannot change your own role or disable your own account. Ask another administrator.");
  }
  if (user.role === "ADMIN" && user.active && (role !== "ADMIN" || !active) && (await wouldLeaveNoAdmin(user.id))) {
    return fail("This is the only active administrator, so they cannot be demoted or disabled.");
  }

  await prisma.adminUser.update({ where: { id: user.id }, data: { name, role, active, ...contact } });
  revalidatePath("/admin/users");
  return { ok: true, message: "Saved." };
}

/** Saves the role permission table. Administrators and the setup area are fixed, so only the other roles' inbox, content and people levels are read. */
export async function saveRolePermissions(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  const rows: { role: string; area: string; level: string }[] = [];
  for (const role of ROLES) {
    if (role === "ADMIN") continue;
    for (const area of SHAREABLE_AREAS) {
      const level = str(fd, `${role}.${area}`, 10);
      if (!isLevel(level)) return fail("One of the choices was not understood. Reload the page and try again.");
      rows.push({ role, area, level });
    }
  }
  await prisma.$transaction(
    rows.map((r) =>
      prisma.rolePermission.upsert({
        where: { role_area: { role: r.role, area: r.area } },
        update: { level: r.level },
        create: r,
      }),
    ),
  );
  // Layouts read the rights on every request, so this refreshes the menus too.
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Role permissions saved. They apply to everyone in those roles straight away." };
}

/** Removes every saved change, so each role goes back to its default. */
export async function resetRolePermissions(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  void fd;
  await prisma.rolePermission.deleteMany();
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Back to the default permissions." };
}

export async function resetUserPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  const id = idOf(fd);
  const user = id ? await prisma.adminUser.findUnique({ where: { id } }) : null;
  if (!user) return fail("This user no longer exists.");

  const password = tempPassword();
  await prisma.adminUser.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  return {
    ok: true,
    message: `New temporary password for ${user.username}: ${password}  (shown once: give it to them privately).`,
  };
}
