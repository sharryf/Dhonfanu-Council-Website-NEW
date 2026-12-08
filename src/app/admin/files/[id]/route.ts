import { createReadStream } from "fs";
import { stat } from "fs/promises";
import { Readable } from "stream";
import { prisma } from "@/lib/db";
import { getAdmin } from "@/lib/auth";
import { allows } from "@/lib/roles";
import { REQUEST_FILE_MIME, storedPath } from "@/lib/request-files";

/** Opens an applicant's document. Only signed-in admins can reach it; the file never has a public address. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return new Response("Unauthorized", { status: 401 });
  if (!allows(admin.rights, "inbox")) return new Response("Forbidden", { status: 403 });
  const id = Number.parseInt((await params).id, 10);
  const item = Number.isInteger(id) ? await prisma.requestFile.findUnique({ where: { id } }) : null;
  const full = item ? storedPath(item.storedName) : null;
  if (!item || !full) return new Response("Not found", { status: 404 });

  try {
    const info = await stat(full);
    const ext = item.storedName.split(".").pop() ?? "";
    const download = new URL(req.url).searchParams.has("download");
    return new Response(Readable.toWeb(createReadStream(full)) as unknown as ReadableStream, {
      headers: {
        "Content-Type": REQUEST_FILE_MIME[ext] ?? "application/octet-stream",
        "Content-Length": String(info.size),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(item.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
