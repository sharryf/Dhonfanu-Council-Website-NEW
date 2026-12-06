/**
 * Retention clean-up: deletes service requests that were completed or rejected, and citizen messages that
 * were resolved, more than 12 months ago, together with any uploaded documents. Run it from the project folder (the one that holds
 * private-uploads), by hand or once a day from cron:
 *
 *   npx tsx prisma/purge-requests.ts            delete
 *   npx tsx prisma/purge-requests.ts --dry-run  only list what would be deleted
 *
 * Keep RETENTION_MONTHS in step with REQUEST_RETENTION_MONTHS in src/lib/constants.ts (it is shown to staff).
 */
import { unlink } from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";

const RETENTION_MONTHS = 12;
const prisma = new PrismaClient();
const FILES_DIR = path.join(process.env.PRIVATE_UPLOAD_DIR || path.join(process.cwd(), "private-uploads"), "requests");

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - RETENTION_MONTHS);

  const old = await prisma.serviceRequest.findMany({
    where: { status: { in: ["COMPLETED", "REJECTED"] }, closedAt: { lt: cutoff } },
    include: { files: { select: { storedName: true } } },
  });
  const oldMessages = await prisma.submission.findMany({ where: { status: "RESOLVED", resolvedAt: { lt: cutoff } } });
  if (!old.length && !oldMessages.length) return console.log("Nothing to delete.");

  for (const r of old) {
    console.log(`${dryRun ? "Would delete" : "Deleting"} ${r.reference} (closed ${r.closedAt?.toISOString().slice(0, 10)}, ${r.files.length} file(s))`);
    if (dryRun) continue;
    await prisma.serviceRequest.delete({ where: { id: r.id } });
    for (const f of r.files) {
      if (/^[0-9a-f-]{36}\.(pdf|jpe?g|png)$/.test(f.storedName)) await unlink(path.join(FILES_DIR, f.storedName)).catch(() => {});
    }
  }
  for (const m of oldMessages) {
    console.log(`${dryRun ? "Would delete" : "Deleting"} message ${m.reference} (resolved ${m.resolvedAt?.toISOString().slice(0, 10)})`);
    if (!dryRun) await prisma.submission.delete({ where: { id: m.id } });
  }
  console.log(`${dryRun ? "Would delete" : "Deleted"} ${old.length} request(s) and ${oldMessages.length} message(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
