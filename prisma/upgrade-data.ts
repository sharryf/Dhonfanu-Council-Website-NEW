/**
 * One-off data update for the About, Downloads and Services changes. Run once after `prisma db push`
 * (running it again is harmless):
 *
 *   npx tsx prisma/upgrade-data.ts
 *
 * 1. Statistics measured in km (or miles / nautical miles) become stops on the distance route line.
 *    Everything else stays in the island numbers band.
 * 2. The single image of the introduction and history blocks becomes the first photo of their slideshow.
 * 3. Service requests sent through the old Contact form move from the Citizen inbox to Service requests,
 *    keeping their reference numbers.
 * 4. Service requests and citizen messages that have no history yet get a first entry, dated when they arrived.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DISTANCE_UNITS = ["km", "kms", "mi", "miles", "nm"];
const SLIDESHOW_KEYS = ["about.intro", "about.history"];

async function main() {
  const stats = await prisma.islandStat.findMany({ where: { kind: "NUMBER" } });
  let moved = 0;
  for (const s of stats) {
    if (!DISTANCE_UNITS.includes(s.unitEn.trim().toLowerCase())) continue;
    await prisma.islandStat.update({ where: { id: s.id }, data: { kind: "DISTANCE" } });
    console.log(`Statistic "${s.labelEn || s.labelDv}" is now a distance.`);
    moved += 1;
  }

  for (const key of SLIDESHOW_KEYS) {
    const content = await prisma.pageContent.findUnique({ where: { key } });
    if (!content?.imageUrl) continue;
    const taken = await prisma.pagePhoto.findFirst({ where: { pageKey: key, url: content.imageUrl } });
    if (!taken) await prisma.pagePhoto.create({ data: { pageKey: key, url: content.imageUrl, order: -1 } });
    await prisma.pageContent.update({ where: { key }, data: { imageUrl: "" } });
    console.log(`The ${key} image is now the first photo of its slideshow.`);
    moved += 1;
  }

  const oldRequests = await prisma.submission.findMany({ where: { type: "SERVICE" }, include: { service: true } });
  for (const m of oldRequests) {
    await prisma.$transaction([
      prisma.serviceRequest.create({
        data: {
          reference: m.reference,
          serviceId: m.serviceId,
          serviceTitleEn: m.service?.titleEn ?? "Service request",
          serviceTitleDv: m.service?.titleDv ?? "ޚިދުމަތަށް އެދުން",
          name: m.name,
          phone: m.phone,
          email: m.email,
          message: [m.subject, m.message].filter(Boolean).join("\n\n"),
          answers: m.answers,
          locale: m.locale,
          status: m.status === "RESOLVED" ? "COMPLETED" : "NEW",
          adminNote: m.adminNote,
          closedAt: m.resolvedAt,
          createdAt: m.createdAt,
        },
      }),
      prisma.submission.delete({ where: { id: m.id } }),
    ]);
    console.log(`Request ${m.reference} moved to Service requests.`);
    moved += 1;
  }

  const bare = await prisma.serviceRequest.findMany({ where: { events: { none: {} } }, select: { id: true, createdAt: true } });
  for (const r of bare) {
    await prisma.requestEvent.create({ data: { requestId: r.id, kind: "SUBMITTED", actor: "applicant", toStatus: "NEW", createdAt: r.createdAt } });
  }
  const bareMessages = await prisma.submission.findMany({ where: { events: { none: {} } }, select: { id: true, createdAt: true } });
  for (const m of bareMessages) {
    await prisma.submissionEvent.create({ data: { submissionId: m.id, kind: "RECEIVED", actor: "sender", toStatus: "NEW", createdAt: m.createdAt } });
  }
  if (bareMessages.length) console.log(`Added a first history entry to ${bareMessages.length} message(s).`);
  moved += bareMessages.length;
  if (bare.length) console.log(`Added a first history entry to ${bare.length} request(s).`);
  moved += bare.length;

  if (!moved) console.log("Nothing needed changing.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
