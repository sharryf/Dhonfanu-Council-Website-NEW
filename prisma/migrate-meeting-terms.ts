/**
 * One-off update for meetings saved before terms existed. Safe to run more than once.
 *
 *   npx tsx prisma/migrate-meeting-terms.ts
 *
 * - A typed name like "ކައުންސިލްގެ 5 ވަނަ ދައުރުގެ 26 ވަނަ އާއްމު ބައްދަލުވުން" gives the term (5) and
 *   number (26); the name is then cleared so the automatic name is shown (it reads the same).
 * - Any other meeting without a term gets the current council term from Site settings.
 */
import { PrismaClient } from "@prisma/client";
import { meetingName } from "../src/lib/meetings";

const prisma = new PrismaClient();

async function main() {
  const site = await prisma.siteConfig.findUnique({ where: { id: 1 } });
  const currentTerm = site?.councilTerm ?? 5;
  const meetings = await prisma.meeting.findMany({ where: { term: 0 } });

  for (const m of meetings) {
    const match = m.title.match(/(\d+)\s*ވަނަ\s*ދައުރުގެ\s*(\d+)\s*ވަނަ/);
    const term = match ? Number(match[1]) : currentTerm;
    const number = match ? Number(match[2]) : m.number;
    const clash = await prisma.meeting.findFirst({ where: { term, type: m.type, number, id: { not: m.id } } });
    if (clash) {
      console.log(`Meeting ${m.id}: number ${number} is already used in term ${term}; set it by hand in the admin.`);
      await prisma.meeting.update({ where: { id: m.id }, data: { term } });
      continue;
    }
    // Keep a typed name only if it says something different from the automatic one.
    const auto = meetingName({ term, number, type: m.type }, "dv");
    const title = m.title.replace(/\s+/g, " ").trim() === auto ? "" : m.title;
    await prisma.meeting.update({ where: { id: m.id }, data: { term, number, title } });
    console.log(`Meeting ${m.id}: term ${term}, ${m.type.toLowerCase()} no. ${number}${title ? " (custom name kept)" : ""}`);
  }
  if (meetings.length === 0) console.log("All meetings already have a term.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
