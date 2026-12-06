import "server-only";
import { randomUUID } from "crypto";
import { mkdir, readdir, rename, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { contentMatches } from "./uploads";

/** Applicant documents are kept outside /public, so they can only be opened by a signed-in admin. */
export const PRIVATE_ROOT = process.env.PRIVATE_UPLOAD_DIR || path.join(process.cwd(), "private-uploads");
const TMP_DIR = path.join(PRIVATE_ROOT, "tmp");
const FILES_DIR = path.join(PRIVATE_ROOT, "requests");

export const REQUEST_FILE_EXT = ["pdf", "jpg", "jpeg", "png"] as const;
export const MAX_REQUEST_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES_PER_REQUEST = 10;
const TMP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const REQUEST_FILE_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export class RequestFileError extends Error {
  constructor(public code: "type" | "size" | "invalid") {
    super(code);
  }
}

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isToken = (value: unknown): value is string => typeof value === "string" && TOKEN.test(value);

/** The name shown to staff: no folders, no odd characters, never empty. */
export function cleanFileName(name: unknown): string {
  const base =
    String(name ?? "")
      .split(/[\\/]/)
      .pop() ?? "";
  return (
    base
      .replace(/[\u0000-\u001f<>:"|?*]/g, "")
      .trim()
      .slice(0, 120) || "file"
  );
}

/** Removes half-finished uploads that were never sent with a request. */
async function sweepTmp() {
  try {
    const now = Date.now();
    for (const name of await readdir(TMP_DIR)) {
      const full = path.join(TMP_DIR, name);
      if (now - (await stat(full)).mtimeMs > TMP_MAX_AGE_MS) await unlink(full).catch(() => {});
    }
  } catch {
    // folder does not exist yet
  }
}

/** Checks and stores one file while the applicant is still filling in the form. Returns its token. */
export async function stageUpload(file: unknown): Promise<string> {
  if (!(file instanceof File) || file.size === 0) throw new RequestFileError("invalid");
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!(REQUEST_FILE_EXT as readonly string[]).includes(ext)) throw new RequestFileError("type");
  if (file.size > MAX_REQUEST_FILE_BYTES) throw new RequestFileError("size");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!contentMatches(ext, buffer)) throw new RequestFileError("type");

  await mkdir(TMP_DIR, { recursive: true });
  void sweepTmp();
  const token = randomUUID();
  await writeFile(path.join(TMP_DIR, `${token}.${ext}`), buffer);
  return token;
}

/** Finds a staged file by its token. */
export async function findStaged(token: string): Promise<{ storedName: string; size: number } | null> {
  if (!isToken(token)) return null;
  try {
    const match = (await readdir(TMP_DIR)).find((n) => n.startsWith(`${token}.`));
    if (!match) return null;
    return { storedName: match, size: (await stat(path.join(TMP_DIR, match))).size };
  } catch {
    return null;
  }
}

/** Moves a staged file into the permanent private folder. */
export async function commitStaged(storedName: string) {
  await mkdir(FILES_DIR, { recursive: true });
  await rename(path.join(TMP_DIR, storedName), path.join(FILES_DIR, storedName));
}

/** Resolves a stored file name to its path, or null when the name isn't one of ours. */
export function storedPath(storedName: string): string | null {
  if (!/^[0-9a-f-]{36}\.(pdf|jpe?g|png)$/.test(storedName)) return null;
  return path.join(FILES_DIR, storedName);
}

export async function removeStored(storedNames: string[]) {
  for (const n of storedNames) {
    const full = storedPath(n);
    if (full) await unlink(full).catch(() => {});
  }
}
