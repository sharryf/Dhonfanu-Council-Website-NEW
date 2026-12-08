"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { destroySession, requireAdmin } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";
import { parseLocalInput, slugify } from "@/lib/format";
import { cleanRichText } from "@/lib/sanitize";
import { normalizeTerm, termLabel } from "@/lib/terms";
import { removeUpload, saveUpload, UploadError, type SavedUpload } from "@/lib/uploads";
import {
  ANNOUNCEMENT_CATEGORIES,
  DOCUMENT_CATEGORIES,
  MEMBER_GROUPS,
  MAX_PAGE_PHOTOS,
  PAGE_KEYS,
  PHOTO_KEYS,
  REQUEST_STATUSES,
  SUBMISSION_STATUSES,
  oneOf,
} from "@/lib/constants";
import { ICON_NAMES } from "@/components/Icon";
import { parseFields, parseOptions } from "@/lib/form-fields";
import { removeStored } from "@/lib/request-files";
import { ATTENDANCE, MEETING_TYPES, RESULTS, VOTES, meetingName, type Attendee, type Vote } from "@/lib/meetings";
import { categoryKey, getNewsCategories } from "@/lib/news-categories";

// --- helpers ----------------------------------------------------------------

const str = (fd: FormData, key: string, max = 5000) => String(fd.get(key) ?? "").trim().slice(0, max);
const bool = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true";
const int = (fd: FormData, key: string, fallback = 0) => {
  const n = Number.parseInt(String(fd.get(key) ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
};
const idOf = (fd: FormData) => {
  const n = Number.parseInt(String(fd.get("id") ?? ""), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const fail = (message: string): FormState => ({ ok: false, message });
const done = (message = "Saved."): FormState => ({ ok: true, message });
const icon = (fd: FormData) => oneOf(ICON_NAMES, str(fd, "icon"), "FileText");

function safeUrl(value: string): string {
  if (!value) return "";
  return /^(https?:\/\/|\/(?!\/))/i.test(value) ? value : "";
}

/** Public pages read the database on every request; this refreshes cached admin views too. */
function refresh() {
  revalidatePath("/", "layout");
}

/**
 * Handles a FileInput: returns the new upload, "removed" when the box was
 * ticked, or null when the current file should be kept.
 */
async function fileChange(fd: FormData, name: string, kind: "image" | "document" | "video"): Promise<SavedUpload | "removed" | null> {
  const saved = await saveUpload(fd.get(name), kind);
  if (saved) return saved;
  return bool(fd, `${name}Remove`) ? "removed" : null;
}

function errorMessage(err: unknown): string {
  if (err instanceof UploadError) return err.message;
  console.error(err);
  return "Something went wrong while saving. Please try again.";
}

// --- session ----------------------------------------------------------------

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const session = await requireAdmin();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const name = str(fd, "name", 80);

  const user = await prisma.adminUser.findUnique({ where: { id: session.uid } });
  if (!user) return fail("Account not found.");

  if (!next && !current) {
    await prisma.adminUser.update({ where: { id: user.id }, data: { name } });
    return done("Profile updated.");
  }
  if (!(await bcrypt.compare(current, user.passwordHash))) return fail("The current password is not correct.");
  if (next.length < 10) return fail("The new password must be at least 10 characters long.");
  if (next !== confirm) return fail("The new passwords do not match.");

  await prisma.adminUser.update({ where: { id: user.id }, data: { name, passwordHash: await bcrypt.hash(next, 12) } });
  return done("Password changed.");
}

// --- site settings ----------------------------------------------------------

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  try {
    const existing = await prisma.siteConfig.findUnique({ where: { id: 1 } });
    const logo = await fileChange(fd, "logo", "image");
    const hero = await fileChange(fd, "heroImage", "image");
    const heroVideo = await fileChange(fd, "heroVideo", "video");

    const lat = Number.parseFloat(str(fd, "mapLat"));
    const lng = Number.parseFloat(str(fd, "mapLng"));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return fail("Map coordinates are not valid. Latitude must be between -90 and 90, longitude between -180 and 180.");
    }
    if (!str(fd, "councilNameEn") && !str(fd, "councilNameDv")) return fail("Enter the council name in at least one language.");

    const data = {
      councilNameEn: str(fd, "councilNameEn", 120),
      councilNameDv: str(fd, "councilNameDv", 120),
      councilTerm: Math.min(99, Math.max(1, int(fd, "councilTerm", 5))),
      taglineEn: str(fd, "taglineEn", 300),
      taglineDv: str(fd, "taglineDv", 300),
      heroTitleEn: str(fd, "heroTitleEn", 160),
      heroTitleDv: str(fd, "heroTitleDv", 160),
      heroSubtitleEn: str(fd, "heroSubtitleEn", 400),
      heroSubtitleDv: str(fd, "heroSubtitleDv", 400),
      hotline: str(fd, "hotline", 30),
      phone: str(fd, "phone", 30),
      viber: str(fd, "viber", 30),
      email: str(fd, "email", 120),
      officeHoursEn: str(fd, "officeHoursEn", 200),
      officeHoursDv: str(fd, "officeHoursDv", 200),
      addressEn: str(fd, "addressEn", 300),
      addressDv: str(fd, "addressDv", 300),
      mapLat: lat,
      mapLng: lng,
      mapZoom: Math.min(19, Math.max(3, int(fd, "mapZoom", 15))),
      facebookUrl: safeUrl(str(fd, "facebookUrl", 300)),
      twitterUrl: safeUrl(str(fd, "twitterUrl", 300)),
      instagramUrl: safeUrl(str(fd, "instagramUrl", 300)),
      youtubeUrl: safeUrl(str(fd, "youtubeUrl", 300)),
      footerNoteEn: str(fd, "footerNoteEn", 300),
      footerNoteDv: str(fd, "footerNoteDv", 300),
      ...(logo ? { logoUrl: logo === "removed" ? "" : logo.url } : {}),
      ...(hero ? { heroImageUrl: hero === "removed" ? "" : hero.url } : {}),
      ...(heroVideo ? { heroVideoUrl: heroVideo === "removed" ? "" : heroVideo.url } : {}),
    };

    await prisma.siteConfig.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
    if (logo) await removeUpload(existing?.logoUrl);
    if (hero) await removeUpload(existing?.heroImageUrl);
    if (heroVideo) await removeUpload(existing?.heroVideoUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done("Site settings saved.");
}

// --- urgent notice ticker ----------------------------------------------------
// Edited from its own page under Content (not Site settings), so editors can update it without any access to the site setup.

export async function saveTicker(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  // One notice per line, English and Dhivehi in the same order. Blank lines stay (a notice may have no translation yet),
  // only trailing ones go. "|" still works as a separator, so older text keeps working. At most 20 notices.
  const notices = (key: string) => {
    const lines = String(fd.get(key) ?? "")
      .slice(0, 6000)
      .split(/\r?\n|\|/)
      .map((n) => n.trim())
      .slice(0, 20);
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    return lines.join("\n");
  };
  const data = { tickerEnabled: bool(fd, "tickerEnabled"), tickerEn: notices("tickerEn"), tickerDv: notices("tickerDv") };
  try {
    await prisma.siteConfig.update({ where: { id: 1 }, data });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done("Notice ticker saved. The public site is already updated.");
}

// --- announcements ----------------------------------------------------------

export async function saveAnnouncement(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  try {
    const titleEn = str(fd, "titleEn", 300);
    const titleDv = str(fd, "titleDv", 300);
    if (!titleEn && !titleDv) return fail("Enter a title in at least one language.");

    const publishDate = parseLocalInput(str(fd, "publishDate")) ?? new Date();
    const deadlineRaw = str(fd, "deadline");
    const deadline = deadlineRaw ? parseLocalInput(deadlineRaw) : null;
    if (deadlineRaw && !deadline) return fail("The deadline is not a valid date and time.");

    const existing = id ? await prisma.announcement.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail("This announcement no longer exists.");
    const file = await fileChange(fd, "attachment", "document");

    const data = {
      refNumber: str(fd, "refNumber", 80),
      category: oneOf(ANNOUNCEMENT_CATEGORIES, str(fd, "category"), "NOTICE"),
      titleEn,
      titleDv,
      contentEn: cleanRichText(String(fd.get("contentEn") ?? "").slice(0, 40000)),
      contentDv: cleanRichText(String(fd.get("contentDv") ?? "").slice(0, 40000)),
      publishDate,
      deadline,
      published: bool(fd, "published"),
      ...(file === "removed" ? { attachmentUrl: "", attachmentName: "", attachmentSize: 0 } : {}),
      ...(file && file !== "removed" ? { attachmentUrl: file.url, attachmentName: file.name, attachmentSize: file.size } : {}),
    };

    if (existing) await prisma.announcement.update({ where: { id: existing.id }, data });
    else await prisma.announcement.create({ data });
    if (file) await removeUpload(existing?.attachmentUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/announcements?saved=1");
}

export async function deleteAnnouncement(fd: FormData) {
  await requireAdmin("content");
  const id = idOf(fd);
  if (id) {
    const item = await prisma.announcement.findUnique({ where: { id } });
    if (item) {
      await prisma.announcement.delete({ where: { id } });
      await removeUpload(item.attachmentUrl);
    }
  }
  refresh();
  redirect("/admin/announcements?deleted=1");
}

// --- news -------------------------------------------------------------------

async function uniqueSlug(base: string, ignoreId?: number): Promise<string> {
  const root = slugify(base) || `news-${Date.now().toString(36)}`;
  let slug = root;
  for (let i = 2; i < 100; i += 1) {
    const clash = await prisma.news.findUnique({ where: { slug } });
    if (!clash || clash.id === ignoreId) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function saveNews(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  try {
    const titleEn = str(fd, "titleEn", 300);
    const titleDv = str(fd, "titleDv", 300);
    if (!titleEn && !titleDv) return fail("Enter a title in at least one language.");

    const existing = id ? await prisma.news.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail("This article no longer exists.");
    const image = await fileChange(fd, "image", "image");

    const data = {
      slug: await uniqueSlug(str(fd, "slug", 100) || existing?.slug || titleEn, existing?.id),
      titleEn,
      titleDv,
      excerptEn: str(fd, "excerptEn", 500),
      excerptDv: str(fd, "excerptDv", 500),
      contentEn: cleanRichText(String(fd.get("contentEn") ?? "")),
      contentDv: cleanRichText(String(fd.get("contentDv") ?? "")),
      category: await validCategory(str(fd, "category", 40)),
      published: bool(fd, "published"),
      featured: bool(fd, "featured"),
      publishedAt: parseLocalInput(str(fd, "publishedAt")) ?? existing?.publishedAt ?? new Date(),
      ...(image ? { imageUrl: image === "removed" ? "" : image.url } : {}),
    };

    if (existing) await prisma.news.update({ where: { id: existing.id }, data });
    else await prisma.news.create({ data });
    if (image) await removeUpload(existing?.imageUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/news?saved=1");
}

/** The chosen category if it still exists, otherwise the first one. */
async function validCategory(key: string): Promise<string> {
  const cats = await getNewsCategories();
  return cats.find((c) => c.key === key)?.key ?? cats[0]?.key ?? "COUNCIL";
}

// --- news categories ----------------------------------------------------------

/** Adds a category, or renames / reorders one. The key stays the same, so articles keep their category. */
export async function saveNewsCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  const nameEn = str(fd, "nameEn", 60);
  const nameDv = str(fd, "nameDv", 60);
  if (!nameEn) return fail("Enter the English name.");
  try {
    const cats = await getNewsCategories();
    const clash = cats.find((c) => c.id !== id && c.nameEn.toLowerCase() === nameEn.toLowerCase());
    if (clash) return fail(`There is already a category called "${clash.nameEn}".`);
    if (id) {
      if (!cats.some((c) => c.id === id)) return fail("This category no longer exists.");
      await prisma.newsCategory.update({ where: { id }, data: { nameEn, nameDv, order: int(fd, "order", 0) } });
    } else {
      const order = Math.max(0, ...cats.map((c) => c.order)) + 1;
      await prisma.newsCategory.create({ data: { key: categoryKey(nameEn, cats.map((c) => c.key)), nameEn, nameDv, order } });
    }
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(id ? "Category saved." : `Added "${nameEn}".`);
}

/** Removes a category. Articles in it must be moved to another category first, so none is left without one. */
export async function deleteNewsCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  try {
    const cats = await getNewsCategories();
    const cat = cats.find((c) => c.id === id);
    if (!cat) return fail("This category no longer exists.");
    if (cats.length === 1) return fail("You need at least one category, so the last one cannot be removed.");
    const used = await prisma.news.count({ where: { category: cat.key } });
    const moveTo = cats.find((c) => c.key === str(fd, "moveTo", 40) && c.id !== cat.id);
    if (used > 0 && !moveTo) return fail(`Choose where to move its ${used} article${used === 1 ? "" : "s"} first.`);
    await prisma.$transaction([
      ...(moveTo ? [prisma.news.updateMany({ where: { category: cat.key }, data: { category: moveTo.key } })] : []),
      prisma.newsCategory.delete({ where: { id: cat.id } }),
    ]);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/news/categories?deleted=1");
}

export async function deleteNews(fd: FormData) {
  await requireAdmin("content");
  const id = idOf(fd);
  if (id) {
    const item = await prisma.news.findUnique({ where: { id } });
    if (item) {
      await prisma.news.delete({ where: { id } });
      await removeUpload(item.imageUrl);
    }
  }
  refresh();
  redirect("/admin/news?deleted=1");
}

// --- council / WDC / staff --------------------------------------------------

const isPastGroup = (group: string) => group === "PAST" || group === "PAST_WDC";
const membersUrl = (group: string) => (isPastGroup(group) ? "/admin/members?tab=past&" : "/admin/members?");
const pastWith = (term: string) => ({ term, group: { in: ["PAST", "PAST_WDC"] } });

/** Past-term copies can share a photo file, so only delete it once nobody uses it. */
async function removeMemberPhoto(url: string | undefined) {
  if (url && (await prisma.member.count({ where: { photoUrl: url } })) === 0) await removeUpload(url);
}

export async function saveMember(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const id = idOf(fd);
  const group = oneOf(MEMBER_GROUPS, str(fd, "group"), "COUNCIL");
  try {
    const nameEn = str(fd, "nameEn", 120);
    const nameDv = str(fd, "nameDv", 120);
    if (!nameEn && !nameDv) return fail("Enter a name in at least one language.");
    const term = normalizeTerm(str(fd, "term", 40));
    if (isPastGroup(group) && !term) return fail("Enter the term this person served, for example 2017 – 2021.");

    const existing = id ? await prisma.member.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail("This person no longer exists.");
    const photo = await fileChange(fd, "photo", "image");

    const data = {
      group,
      nameEn,
      nameDv,
      roleEn: str(fd, "roleEn", 160),
      roleDv: str(fd, "roleDv", 160),
      term,
      email: str(fd, "email", 120),
      phone: str(fd, "phone", 30),
      order: int(fd, "order", 0),
      ...(photo ? { photoUrl: photo === "removed" ? "" : photo.url } : {}),
    };

    if (existing) await prisma.member.update({ where: { id: existing.id }, data });
    else await prisma.member.create({ data });
    if (photo) await removeMemberPhoto(existing?.photoUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect(`${membersUrl(group)}saved=1`);
}

export async function deleteMember(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  let group = "";
  if (id) {
    const item = await prisma.member.findUnique({ where: { id } });
    if (item) {
      group = item.group;
      await prisma.member.delete({ where: { id } });
      await removeMemberPhoto(item.photoUrl);
    }
  }
  refresh();
  redirect(`${membersUrl(group)}deleted=1`);
}

/** Reads and validates the start/end year pair used by the past-term forms. */
function termYears(fd: FormData): { startYear: number; endYear: number; label: string } | null {
  const startYear = int(fd, "startYear");
  const endYear = int(fd, "endYear");
  if (startYear < 1900 || endYear > 2200 || endYear <= startYear) return null;
  return { startYear, endYear, label: termLabel(startYear, endYear) };
}
const BAD_YEARS = "Enter a start year and a later end year, for example 2017 and 2021.";

export async function addPastTerm(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const term = termYears(fd);
  if (!term) return fail(BAD_YEARS);
  try {
    const exists =
      (await prisma.pastTerm.count({ where: { label: term.label } })) +
      (await prisma.member.count({ where: pastWith(term.label) }));
    if (exists) return fail(`The term ${term.label} is already listed below.`);
    await prisma.pastTerm.create({ data: term });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(`Added ${term.label}. Now add its members below.`);
}

/** Changes a term's years and moves everyone in it along. Never merges two terms. */
export async function renamePastTerm(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const oldLabel = str(fd, "oldLabel", 40);
  const term = termYears(fd);
  if (!term) return fail(BAD_YEARS);
  if (term.label === oldLabel) return done("The years are unchanged.");
  try {
    const taken =
      (await prisma.pastTerm.count({ where: { label: term.label } })) +
      (await prisma.member.count({ where: pastWith(term.label) }));
    if (taken) return fail(`The term ${term.label} already exists, so nothing was changed.`);
    await prisma.$transaction([
      prisma.pastTerm.deleteMany({ where: { label: oldLabel } }),
      prisma.pastTerm.create({ data: term }),
      prisma.member.updateMany({ where: pastWith(oldLabel), data: { term: term.label } }),
    ]);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/members?tab=past&saved=1");
}

export async function deletePastTerm(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  const term = id ? await prisma.pastTerm.findUnique({ where: { id } }) : null;
  // Only empty terms can be removed, so people are never deleted by accident.
  if (term && (await prisma.member.count({ where: pastWith(term.label) })) === 0) {
    await prisma.pastTerm.delete({ where: { id: term.id } });
  }
  refresh();
  redirect("/admin/members?tab=past&deleted=1");
}

/** Copies the current council and WDC into past terms. The current lists are left unchanged. */
export async function endCurrentTerm(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const term = termYears(fd);
  if (!term) return fail(BAD_YEARS);
  if (!bool(fd, "confirm")) return fail("Tick the box to confirm.");
  let copied = 0;
  try {
    const current = await prisma.member.findMany({ where: { group: { in: ["COUNCIL", "WDC"] } } });
    if (current.length === 0) return fail("There are no current council or WDC members to copy.");
    if (await prisma.member.count({ where: pastWith(term.label) })) {
      return fail(`Past members already exist for ${term.label}, so nothing was copied.`);
    }
    await prisma.$transaction([
      prisma.pastTerm.upsert({ where: { label: term.label }, update: {}, create: term }),
      prisma.member.createMany({
        data: current.map((m) => ({
          group: m.group === "WDC" ? "PAST_WDC" : "PAST",
          nameEn: m.nameEn,
          nameDv: m.nameDv,
          roleEn: m.roleEn,
          roleDv: m.roleDv,
          photoUrl: m.photoUrl,
          order: m.order,
          term: term.label,
        })),
      }),
    ]);
    copied = current.length;
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(`Copied ${copied} people to Past terms (${term.label}). Now update the current lists.`);
}

// --- council meetings and decisions -----------------------------------------

type MeetingPayload = { attendance: Attendee[]; decisions: { summary: string; result: string; votes: Vote[] }[] };

/** Re-reads everything the browser sent; only known values get through. */
function readMeetingPayload(raw: string): MeetingPayload | null {
  try {
    const data = JSON.parse(raw) as MeetingPayload;
    const attendance = data.attendance.slice(0, 50).map((a) => ({
      nameEn: String(a.nameEn ?? "").slice(0, 120),
      nameDv: String(a.nameDv ?? "").slice(0, 120),
      status: oneOf(ATTENDANCE, a.status, "ABSENT"),
    }));
    const decisions = data.decisions.slice(0, 100).map((d) => ({
      summary: String(d.summary ?? "").trim().slice(0, 2000),
      result: RESULTS.find((r) => r === d.result) ?? "",
      // Only members who were present can have a vote.
      votes: attendance.map((a, i): Vote => (a.status === "PRESENT" ? (VOTES.find((v) => v === d.votes?.[i]) ?? "") : "")),
    }));
    return { attendance, decisions };
  } catch {
    return null;
  }
}

export async function saveMeeting(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  let savedId = 0;
  try {
    const term = int(fd, "term");
    const number = int(fd, "number");
    const type = oneOf(MEETING_TYPES, str(fd, "type"), "REGULAR");
    const date = parseLocalInput(str(fd, "date", 10));
    if (term < 1 || term > 99) return fail("Enter the council term (ދައުރު), e.g. 5.");
    if (number < 1) return fail("Enter the meeting number.");
    if (!date) return fail("Enter the meeting date.");

    const payload = readMeetingPayload(String(fd.get("payload") ?? ""));
    if (!payload) return fail("The form could not be read. Reload the page and try again.");
    const published = bool(fd, "published");
    // A completely blank decision row is simply dropped.
    const decisions = payload.decisions.filter((d) => d.summary || d.result || d.votes.some(Boolean));

    for (const [i, d] of decisions.entries()) {
      const label = `Decision ${i + 1}`;
      if (!d.summary) return fail(`${label} needs a summary.`);
      if (!published) continue;
      if (!d.result) return fail(`${label}: choose a result before publishing.`);
      const missing = payload.attendance.some((a, n) => a.status === "PRESENT" && !d.votes[n]);
      if (missing) return fail(`${label}: record a vote for every member present before publishing.`);
    }
    if (published && decisions.length === 0) return fail("Add at least one decision before publishing.");

    // Regular and emergency meetings are numbered separately within each term.
    const clash = await prisma.meeting.findFirst({ where: { term, type, number, ...(id ? { id: { not: id } } : {}) } });
    if (clash) return fail(`${meetingName({ term, type, number }, "en")} already exists.`);

    const existing = id ? await prisma.meeting.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail("This meeting no longer exists.");

    const file = await fileChange(fd, "minutes", "document");
    const decisionsFile = await fileChange(fd, "decisionsPdf", "document");
    // Both documents must be PDFs; anything else just uploaded is removed again.
    const notPdf = [file, decisionsFile].some((f) => f && f !== "removed" && f.ext !== "pdf");
    if (notPdf) {
      for (const f of [file, decisionsFile]) if (f && f !== "removed") await removeUpload(f.url);
      return fail("The minutes and the decisions document must be PDF files.");
    }

    const data = {
      term,
      number,
      date,
      type,
      // Only kept when "use a custom name" is ticked; otherwise the automatic name is used.
      title: bool(fd, "customName") ? str(fd, "title", 160) : "",
      published,
      attendance: JSON.stringify(payload.attendance),
      ...(file === "removed" ? { minutesUrl: "", minutesName: "", minutesSize: 0 } : {}),
      ...(file && file !== "removed" ? { minutesUrl: file.url, minutesName: file.name, minutesSize: file.size } : {}),
      ...(decisionsFile === "removed" ? { decisionsUrl: "", decisionsName: "", decisionsSize: 0 } : {}),
      ...(decisionsFile && decisionsFile !== "removed"
        ? { decisionsUrl: decisionsFile.url, decisionsName: decisionsFile.name, decisionsSize: decisionsFile.size }
        : {}),
    };
    const rows = decisions.map((d, i) => ({ position: i + 1, summary: d.summary, result: d.result, votes: JSON.stringify(d.votes) }));

    if (existing) {
      await prisma.meeting.update({ where: { id: existing.id }, data: { ...data, decisions: { deleteMany: {}, create: rows } } });
      savedId = existing.id;
      if (file) await removeUpload(existing.minutesUrl);
      if (decisionsFile) await removeUpload(existing.decisionsUrl);
    } else {
      savedId = (await prisma.meeting.create({ data: { ...data, decisions: { create: rows } } })).id;
    }
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  // A new meeting moves to its edit page so a second save cannot create a copy.
  redirect(id ? "/admin/decisions?saved=1" : `/admin/decisions/${savedId}?saved=1`);
}

export async function deleteMeeting(fd: FormData) {
  await requireAdmin("content");
  const id = idOf(fd);
  if (id) {
    const item = await prisma.meeting.findUnique({ where: { id } });
    if (item) {
      await prisma.meeting.delete({ where: { id } });
      await removeUpload(item.minutesUrl);
      await removeUpload(item.decisionsUrl);
    }
  }
  refresh();
  redirect("/admin/decisions?deleted=1");
}

// --- downloads --------------------------------------------------------------

export async function saveDocument(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("content");
  const id = idOf(fd);
  try {
    const titleEn = str(fd, "titleEn", 300);
    const titleDv = str(fd, "titleDv", 300);
    if (!titleEn && !titleDv) return fail("Enter a title in at least one language.");

    const existing = id ? await prisma.document.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail("This document no longer exists.");
    const file = await saveUpload(fd.get("file"), "document");
    if (!file && !existing?.fileUrl) return fail("Choose a file to upload.");

    const yearRaw = int(fd, "year", 0);
    const data = {
      category: oneOf(DOCUMENT_CATEGORIES, str(fd, "category"), "FORM"),
      titleEn,
      titleDv,
      descriptionEn: str(fd, "descriptionEn", 500),
      descriptionDv: str(fd, "descriptionDv", 500),
      keywords: str(fd, "keywords", 300),
      year: yearRaw >= 1900 && yearRaw <= 2200 ? yearRaw : null,
      published: bool(fd, "published"),
      pinned: bool(fd, "pinned"),
      publishedAt: parseLocalInput(str(fd, "publishedAt")) ?? existing?.publishedAt ?? new Date(),
      ...(file ? { fileUrl: file.url, fileName: file.name, fileType: file.ext, fileSize: file.size } : {}),
    };

    if (existing) await prisma.document.update({ where: { id: existing.id }, data });
    else await prisma.document.create({ data });
    if (file) await removeUpload(existing?.fileUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/documents?saved=1");
}

/** Pin button on the admin documents list. */
export async function togglePinDocument(fd: FormData) {
  await requireAdmin("content");
  const id = idOf(fd);
  const item = id ? await prisma.document.findUnique({ where: { id } }) : null;
  if (!item) return;
  await prisma.document.update({ where: { id: item.id }, data: { pinned: !item.pinned } });
  refresh();
}

export async function deleteDocument(fd: FormData) {
  await requireAdmin("content");
  const id = idOf(fd);
  if (id) {
    const item = await prisma.document.findUnique({ where: { id } });
    if (item) {
      await prisma.document.delete({ where: { id } });
      await removeUpload(item.fileUrl);
    }
  }
  refresh();
  redirect("/admin/documents?deleted=1");
}

// --- e-services -------------------------------------------------------------

export async function saveService(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  const id = idOf(fd);
  try {
    const titleEn = str(fd, "titleEn", 160);
    const titleDv = str(fd, "titleDv", 160);
    if (!titleEn && !titleDv) return fail("Enter a title in at least one language.");
    const linkRaw = str(fd, "linkUrl", 300);
    if (linkRaw && !safeUrl(linkRaw)) return fail('The link must start with "https://" (or "/" for a page on this site).');
    const documentIds = fd
      .getAll("documentIds")
      .map((v) => Number.parseInt(String(v), 10))
      .filter((n) => Number.isInteger(n) && n > 0);

    const fields = parseFields(String(fd.get("fields") ?? "[]"));
    for (const [i, f] of fields.entries()) {
      if (!f.labelEn && !f.labelDv) return fail(`Field ${i + 1} needs a label.`);
      if (f.type === "SELECT" && parseOptions(f.options).length < 2) return fail(`Field ${i + 1}: enter at least two dropdown choices.`);
    }

    const data = {
      fields: JSON.stringify(fields),
      titleEn,
      titleDv,
      descriptionEn: str(fd, "descriptionEn", 600),
      descriptionDv: str(fd, "descriptionDv", 600),
      icon: icon(fd),
      categoryId: (await prisma.serviceCategory.findUnique({ where: { id: int(fd, "categoryId", 0) } }))?.id ?? null,
      popular: bool(fd, "popular"),
      linkUrl: linkRaw,
      feeEn: str(fd, "feeEn", 80),
      feeDv: str(fd, "feeDv", 80),
      durationEn: str(fd, "durationEn", 80),
      durationDv: str(fd, "durationDv", 80),
      requirementsEn: str(fd, "requirementsEn", 2000),
      requirementsDv: str(fd, "requirementsDv", 2000),
      documentIds: documentIds.join(","),
      featured: bool(fd, "featured"),
      active: bool(fd, "active"),
      accepting: bool(fd, "accepting"),
      askNationalId: bool(fd, "askNationalId"),
      order: int(fd, "order", 0),
    };
    if (id) await prisma.service.update({ where: { id }, data });
    else await prisma.service.create({ data });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  redirect("/admin/services?saved=1");
}

// --- service categories (filter tabs on the Services page) ---------------------

/** Adds a category, or renames / reorders one. Services keep pointing at it, so renaming updates them all. */
export async function saveServiceCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("setup");
  const id = idOf(fd);
  const nameEn = str(fd, "nameEn", 60);
  const nameDv = str(fd, "nameDv", 60);
  if (!nameEn) return fail("Enter the English name.");
  try {
    const cats = await prisma.serviceCategory.findMany();
    const clash = cats.find((c) => c.id !== id && c.nameEn.toLowerCase() === nameEn.toLowerCase());
    if (clash) return fail(`There is already a category called "${clash.nameEn}".`);
    if (id) {
      if (!cats.some((c) => c.id === id)) return fail("This category no longer exists.");
      await prisma.serviceCategory.update({ where: { id }, data: { nameEn, nameDv, order: int(fd, "order", 0) } });
    } else {
      const order = Math.max(0, ...cats.map((c) => c.order)) + 1;
      await prisma.serviceCategory.create({ data: { nameEn, nameDv, order } });
    }
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(id ? "Category saved." : `Added "${nameEn}".`);
}

/** Removes a category. Its services are not deleted; they move to "Other services". */
export async function deleteServiceCategory(fd: FormData) {
  await requireAdmin("setup");
  const id = idOf(fd);
  if (id) await prisma.serviceCategory.deleteMany({ where: { id } });
  refresh();
  redirect("/admin/services/categories?deleted=1");
}

export async function deleteService(fd: FormData) {
  await requireAdmin("setup");
  const id = idOf(fd);
  if (id) await prisma.service.deleteMany({ where: { id } });
  refresh();
  redirect("/admin/services?deleted=1");
}

// --- island profile: text blocks, statistics, facilities --------------------

export async function savePageContent(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  try {
    const key = str(fd, "key", 60);
    const def = PAGE_KEYS.find((p) => p.key === key);
    if (!def) return fail("Unknown content block.");

    const existing = await prisma.pageContent.findUnique({ where: { key } });
    const image = def.hasImage ? await fileChange(fd, "image", "image") : null;
    const data = {
      titleEn: str(fd, "titleEn", 200),
      titleDv: str(fd, "titleDv", 200),
      bodyEn: str(fd, "bodyEn", 10000),
      bodyDv: str(fd, "bodyDv", 10000),
      ...(image ? { imageUrl: image === "removed" ? "" : image.url } : {}),
    };
    await prisma.pageContent.upsert({ where: { key }, update: data, create: { key, ...data } });
    if (key === "about.hanifaru") {
      // The small label above the heading is kept in its own row.
      const badge = { titleEn: str(fd, "badgeEn", 80), titleDv: str(fd, "badgeDv", 80) };
      const bkey = "about.hanifaru.badge";
      await prisma.pageContent.upsert({ where: { key: bkey }, update: badge, create: { key: bkey, ...badge } });
    }
    if (image) await removeUpload(existing?.imageUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done();
}

// Slideshow photos of a text block. Order is kept as 0, 1, 2… so "move up / down" is a simple swap.

const photoOrder = [{ order: "asc" as const }, { id: "asc" as const }];

export async function addPagePhotos(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const key = str(fd, "key", 60);
  if (!PHOTO_KEYS.includes(key)) return fail("Unknown content block.");
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return fail("Choose one or more photos first.");

  const existing = await prisma.pagePhoto.findMany({ where: { pageKey: key }, orderBy: photoOrder });
  if (existing.length + files.length > MAX_PAGE_PHOTOS) {
    return fail(`A slideshow holds up to ${MAX_PAGE_PHOTOS} photos. There is room for ${MAX_PAGE_PHOTOS - existing.length} more.`);
  }

  // Check every file before keeping any, so one bad file doesn't leave half an upload behind.
  const saved: SavedUpload[] = [];
  try {
    for (const file of files) {
      const upload = await saveUpload(file, "image");
      if (upload) saved.push(upload);
    }
    const start = existing.length ? Math.max(...existing.map((p) => p.order)) + 1 : 0;
    await prisma.pagePhoto.createMany({ data: saved.map((u, i) => ({ pageKey: key, url: u.url, order: start + i })) });
  } catch (err) {
    await Promise.all(saved.map((u) => removeUpload(u.url)));
    return fail(errorMessage(err));
  }
  refresh();
  return done(saved.length === 1 ? "Photo added." : `${saved.length} photos added.`);
}

export async function savePagePhoto(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const id = idOf(fd);
  if (!id) return fail("Unknown photo.");
  try {
    await prisma.pagePhoto.update({ where: { id }, data: { captionEn: str(fd, "captionEn", 160), captionDv: str(fd, "captionDv", 160) } });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done();
}

export async function movePagePhoto(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  const photo = id ? await prisma.pagePhoto.findUnique({ where: { id } }) : null;
  if (!photo) return;
  const list = await prisma.pagePhoto.findMany({ where: { pageKey: photo.pageKey }, orderBy: photoOrder });
  const from = list.findIndex((p) => p.id === photo.id);
  const to = from + (fd.get("direction") === "up" ? -1 : 1);
  if (to < 0 || to >= list.length) return;
  [list[from], list[to]] = [list[to], list[from]];
  await prisma.$transaction(list.map((p, order) => prisma.pagePhoto.update({ where: { id: p.id }, data: { order } })));
  refresh();
}

export async function deletePagePhoto(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  const photo = id ? await prisma.pagePhoto.findUnique({ where: { id } }) : null;
  if (!photo) return;
  await prisma.pagePhoto.delete({ where: { id: photo.id } });
  await removeUpload(photo.url);
  refresh();
}

export async function saveStat(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const id = idOf(fd);
  try {
    const labelEn = str(fd, "labelEn", 80);
    const labelDv = str(fd, "labelDv", 80);
    const value = str(fd, "value", 30);
    if ((!labelEn && !labelDv) || !value) return fail("A label and a value are required.");
    const data = { labelEn, labelDv, value, unitEn: str(fd, "unitEn", 20), unitDv: str(fd, "unitDv", 20), icon: icon(fd), kind: fd.get("kind") === "DISTANCE" ? "DISTANCE" : "NUMBER", order: int(fd, "order", 0) };
    if (id) await prisma.islandStat.update({ where: { id }, data });
    else await prisma.islandStat.create({ data });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(id ? "Saved." : "Added.");
}

export async function deleteStat(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  if (id) await prisma.islandStat.deleteMany({ where: { id } });
  refresh();
}

export async function saveFacility(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin("people");
  const id = idOf(fd);
  try {
    const nameEn = str(fd, "nameEn", 120);
    const nameDv = str(fd, "nameDv", 120);
    if (!nameEn && !nameDv) return fail("Enter a name in at least one language.");
    const existing = id ? await prisma.facility.findUnique({ where: { id } }) : null;
    const photo = await fileChange(fd, "photo", "image");
    const data = {
      ...(photo ? { photoUrl: photo === "removed" ? "" : photo.url } : {}),
      nameEn,
      nameDv,
      descriptionEn: str(fd, "descriptionEn", 300),
      descriptionDv: str(fd, "descriptionDv", 300),
      phone: str(fd, "phone", 30),
      icon: icon(fd),
      order: int(fd, "order", 0),
    };
    if (id) await prisma.facility.update({ where: { id }, data });
    else await prisma.facility.create({ data });
    if (photo) await removeUpload(existing?.photoUrl);
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done(id ? "Saved." : "Added.");
}

export async function deleteFacility(fd: FormData) {
  await requireAdmin("people");
  const id = idOf(fd);
  const existing = id ? await prisma.facility.findUnique({ where: { id } }) : null;
  if (id) await prisma.facility.deleteMany({ where: { id } });
  await removeUpload(existing?.photoUrl);
  refresh();
}

// --- service requests --------------------------------------------------------

export async function updateServiceRequest(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("inbox");
  const id = idOf(fd);
  if (!id) return fail("Unknown request.");
  try {
    const existing = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existing) return fail("This request no longer exists.");
    const status = oneOf(REQUEST_STATUSES, str(fd, "status"), "NEW");
    const closed = status === "COMPLETED" || status === "REJECTED";
    const now = new Date();
    const publicNote = str(fd, "publicNote", 1000);
    const adminNote = str(fd, "adminNote", 2000);
    const event = (kind: string, extra: { fromStatus?: string; toStatus?: string; note?: string } = {}) => ({
      kind,
      actor: admin.username,
      ...extra,
    });
    const events = [
      ...(status !== existing.status ? [event("STATUS", { fromStatus: existing.status, toStatus: status })] : []),
      ...(publicNote !== existing.publicNote ? [event("PUBLIC_NOTE", { note: publicNote })] : []),
      ...(adminNote !== existing.adminNote ? [event("STAFF_NOTE")] : []),
      ...(existing.archivedAt && !closed ? [event("RESTORED")] : []),
    ];
    await prisma.serviceRequest.update({
      where: { id },
      data: {
        status,
        publicNote,
        adminNote,
        events: { create: events },
        // The dates on the applicant's tracking page: when work started, and when it ended.
        startedAt: status === "NEW" ? null : (existing.startedAt ?? (status === "IN_PROGRESS" ? now : null)),
        closedAt: closed ? (existing.status === status ? existing.closedAt : now) : null,
        // Reopening a request brings it back out of the archive.
        archivedAt: closed ? existing.archivedAt : null,
      },
    });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done("Updated.");
}

/** Archive or restore a request. Only finished requests (completed or rejected) can be archived. */
export async function toggleArchiveServiceRequest(fd: FormData) {
  const admin = await requireAdmin("inbox");
  const id = idOf(fd);
  const existing = id ? await prisma.serviceRequest.findUnique({ where: { id } }) : null;
  if (existing && (existing.archivedAt || existing.status === "COMPLETED" || existing.status === "REJECTED")) {
    await prisma.serviceRequest.update({
      where: { id: existing.id },
      data: {
        archivedAt: existing.archivedAt ? null : new Date(),
        events: { create: { kind: existing.archivedAt ? "RESTORED" : "ARCHIVED", actor: admin.username } },
      },
    });
  }
  refresh();
}

export async function deleteServiceRequest(fd: FormData) {
  await requireAdmin("inbox");
  const id = idOf(fd);
  if (id) {
    // The documents are deleted with the request, from the database and from the disk.
    const files = await prisma.requestFile.findMany({ where: { requestId: id }, select: { storedName: true } });
    await prisma.serviceRequest.deleteMany({ where: { id } });
    await removeStored(files.map((f) => f.storedName));
  }
  refresh();
}

// --- citizen submissions inbox ----------------------------------------------

export async function updateSubmission(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("inbox");
  const id = idOf(fd);
  if (!id) return fail("Unknown message.");
  try {
    const status = oneOf(SUBMISSION_STATUSES, str(fd, "status"), "NEW");
    const existing = await prisma.submission.findUnique({ where: { id } });
    if (!existing) return fail("This message no longer exists.");
    const adminNote = str(fd, "adminNote", 2000);
    const resolved = status === "RESOLVED";
    const event = (kind: string, extra: { fromStatus?: string; toStatus?: string } = {}) => ({ kind, actor: admin.username, ...extra });
    const events = [
      ...(status !== existing.status ? [event("STATUS", { fromStatus: existing.status, toStatus: status })] : []),
      ...(adminNote !== existing.adminNote ? [event("STAFF_NOTE")] : []),
      ...(existing.archivedAt && !resolved ? [event("RESTORED")] : []),
    ];
    await prisma.submission.update({
      where: { id },
      data: {
        status,
        adminNote,
        resolvedAt: resolved ? (existing.resolvedAt ?? new Date()) : null,
        // Reopening a message brings it back out of the archive.
        archivedAt: resolved ? existing.archivedAt : null,
        events: { create: events },
      },
    });
  } catch (err) {
    return fail(errorMessage(err));
  }
  refresh();
  return done("Updated.");
}

/** Archive or restore a message. Only resolved messages can be archived. */
export async function toggleArchiveSubmission(fd: FormData) {
  const admin = await requireAdmin("inbox");
  const id = idOf(fd);
  const existing = id ? await prisma.submission.findUnique({ where: { id } }) : null;
  if (existing && (existing.archivedAt || existing.status === "RESOLVED")) {
    await prisma.submission.update({
      where: { id: existing.id },
      data: {
        archivedAt: existing.archivedAt ? null : new Date(),
        events: { create: { kind: existing.archivedAt ? "RESTORED" : "ARCHIVED", actor: admin.username } },
      },
    });
  }
  refresh();
}

export async function deleteSubmission(fd: FormData) {
  await requireAdmin("inbox");
  const id = idOf(fd);
  if (id) await prisma.submission.deleteMany({ where: { id } });
  refresh();
}
