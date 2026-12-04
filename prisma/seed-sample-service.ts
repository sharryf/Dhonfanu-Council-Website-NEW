/**
 * Adds a sample "Land request" service with custom form fields, if no service has
 * fields yet. It never changes or deletes existing services.
 *
 *   npx tsx prisma/seed-sample-service.ts
 */
import { PrismaClient } from "@prisma/client";

const field = (id: string, type: string, labelEn: string, labelDv: string, required = true, options = "") => ({
  id,
  type,
  labelEn,
  labelDv,
  required,
  helpEn: "",
  helpDv: "",
  options,
});

export async function seedSampleService(prisma: PrismaClient) {
  if (await prisma.service.count({ where: { fields: { not: "[]" } } })) {
    console.log("A service with custom fields already exists — skipped.");
    return;
  }
  await prisma.service.create({
    data: {
      order: 9,
      icon: "FileText",
      featured: false,
      titleEn: "Land request",
      titleDv: "ބިމަށް އެދުން",
      descriptionEn: "Apply to the council for a plot of land.",
      descriptionDv: "ބިމަކަށް އެދި ކައުންސިލަށް ހުށަހެޅުން.",
      fields: JSON.stringify([
        field("idcard", "TEXT", "ID card number", "އައި.ޑީ ކާޑު ނަންބަރު"),
        field("address", "TEXT", "Current address", "މިހާރުގެ އެޑްރެސް"),
        field("purpose", "SELECT", "Purpose of land", "ބިން ބޭނުންކުރާ ގޮތް", true, "Housing | ގެދޮރު\nBusiness | ވިޔަފާރި\nFarming | ދަނޑުވެރިކަން"),
        field("details", "LONG", "Details", "އިތުރު ތަފްޞީލު", false),
      ]),
    },
  });
  console.log("Sample land request service added.");
}

// Run directly; not when imported by seed.ts.
if (/seed-sample-service\.(ts|js)$/.test((process.argv[1] ?? "").replace(/\\/g, "/"))) {
  const prisma = new PrismaClient();
  seedSampleService(prisma)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
