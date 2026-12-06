/**
 * Sample service-page details for the seeded services: fee, time, what to bring, related forms and
 * a few request-form questions. Used by seed.ts; the council edits all of it in Admin → E-Services.
 */
import type { PrismaClient } from "@prisma/client";

type Field = {
  id: string;
  labelEn: string;
  labelDv: string;
  type: string;
  required: boolean;
  helpEn?: string;
  helpDv?: string;
  options?: string;
  maxFiles?: number;
};

type Details = {
  feeEn: string;
  feeDv: string;
  durationEn: string;
  durationDv: string;
  requirementsEn: string[];
  requirementsDv: string[];
  /** Seed document file names (see the Downloads list in seed.ts) */
  documents: string[];
  fields?: Field[];
};

const ID_CARD = { en: "Your National ID card", dv: "ދިވެހި ރައްޔިތެއްކަން ދޭހަކުރާ ކާޑު" };

export const SERVICE_DETAILS: Record<string, Details> = {
  "Request for Information": {
    feeEn: "Free",
    feeDv: "ފީއެއް ނެތް",
    durationEn: "Within 21 days",
    durationDv: "21 ދުވަހުގެ ތެރޭގައި",
    requirementsEn: [ID_CARD.en, "A clear description of the information you need"],
    requirementsDv: [ID_CARD.dv, "ބޭނުންވާ މަޢުލޫމާތު ސާފުކޮށް ބަޔާންކުރުން"],
    documents: ["request-for-information-form"],
    fields: [
      { id: "info", labelEn: "Information you are asking for", labelDv: "ހޯދަން ބޭނުންވާ މަޢުލޫމާތު", type: "LONG", required: true },
      {
        id: "format",
        labelEn: "How would you like to receive it?",
        labelDv: "މަޢުލޫމާތު ލިބިގަންނަން ބޭނުންވާ ގޮތް",
        type: "SELECT",
        required: true,
        options: "By email | އީމެއިލުން\nPrinted copy from the office | އިދާރާއިން ޗާޕުކޮށް\nView at the office | އިދާރާއަށް ގޮސް ބަލާލުން",
      },
    ],
  },
  "Permits & Registrations": {
    feeEn: "Depends on the permit",
    feeDv: "ހުއްދައަށް ބަލައިގެން",
    durationEn: "3 working days",
    durationDv: "3 ބަންދު ނޫން ދުވަސް",
    requirementsEn: [ID_CARD.en, "Details of the event, stall, vehicle or vessel"],
    requirementsDv: [ID_CARD.dv, "ޙަރަކާތް، ސްޓޯލް، ވެހިކަލް ނުވަތަ އުޅަނދުގެ މަޢުލޫމާތު"],
    documents: ["event-and-venue-permit-application"],
  },
  "Waste Collection": {
    feeEn: "As per the fee schedule",
    feeDv: "ފީގެ ތާވަލާ އެއްގޮތަށް",
    durationEn: "2 working days",
    durationDv: "2 ބަންދު ނޫން ދުވަސް",
    requirementsEn: ["House or business name", "Plot number"],
    requirementsDv: ["ގޭގެ ނުވަތަ ވިޔަފާރީގެ ނަން", "ގޯތީގެ ނަންބަރު"],
    documents: ["waste-collection-registration-form", "waste-management-regulation"],
    fields: [
      {
        id: "kind",
        labelEn: "What do you need?",
        labelDv: "ބޭނުންވަނީ ކޮން ޚިދުމަތެއް؟",
        type: "SELECT",
        required: true,
        options:
          "Weekly collection for a home | ގެއަކުން ހަފްތާއަކު ކުނި ނެގުން\nWeekly collection for a business | ވިޔަފާރިއަކުން ހަފްތާއަކު ކުނި ނެގުން\nBulk pick-up (furniture, appliances) | ބޮޑެތި ތަކެތި ނެގުން",
      },
      { id: "plot", labelEn: "Plot number", labelDv: "ގޯތީގެ ނަންބަރު", type: "TEXT", required: false },
    ],
  },
  "Land & Housing": {
    feeEn: "MVR 100",
    feeDv: "100 ރުފިޔާ",
    durationEn: "5 working days",
    durationDv: "5 ބަންދު ނޫން ދުވަސް",
    requirementsEn: ["Copy of your National ID card", "Land ownership letter", "Site plan and drawings (for building permits)"],
    requirementsDv: ["ދިވެހި ރައްޔިތެއްކަން ދޭހަކުރާ ކާޑުގެ ކޮޕީ", "ބިމުގެ ވެރިފަރާތްކަން ދޭހަކުރާ ލިޔުން", "ސައިޓް ޕްލޭނާއި ޑްރޯއިންގް (ޢިމާރާތްކުރުމުގެ ހުއްދައަށް)"],
    documents: ["building-permit-application", "draft-land-use-plan-2027-2031"],
    fields: [
      { id: "plot", labelEn: "Plot number", labelDv: "ގޯތީގެ ނަންބަރު", type: "TEXT", required: true },
      {
        id: "work",
        labelEn: "Type of request",
        labelDv: "އެދޭ ކަމުގެ ބާވަތް",
        type: "SELECT",
        required: true,
        options: "Plot registration | ގޯތި ރަޖިސްޓްރީ\nBoundary letter | އިންފާރުގެ ލިޔުން\nBuilding permit | ޢިމާރާތްކުރުމުގެ ހުއްދަ",
      },
      {
        id: "idcopy",
        labelEn: "Copy of your National ID card",
        labelDv: "ދިވެހި ރައްޔިތެއްކަން ދޭހަކުރާ ކާޑުގެ ކޮޕީ",
        type: "FILE",
        required: true,
        maxFiles: 1,
      },
      { id: "plans", labelEn: "Site plan and drawings", labelDv: "ސައިޓް ޕްލޭނާއި ޑްރޯއިންގް", type: "FILE", required: false, maxFiles: 3 },
    ],
  },
  "Venue Booking": {
    feeEn: "MVR 50 an hour",
    feeDv: "ގަޑިއިރަކަށް 50 ރުފިޔާ",
    durationEn: "1 working day",
    durationDv: "1 ބަންދު ނޫން ދުވަސް",
    requirementsEn: ["Date and time of the event", "Expected number of people"],
    requirementsDv: ["ޙަރަކާތް ބާއްވާ ތާރީޚާއި ގަޑި", "ބައިވެރިވާނެ ކަމަށް ލަފާކުރާ މީހުންގެ ޢަދަދު"],
    documents: ["event-and-venue-permit-application"],
    fields: [
      {
        id: "venue",
        labelEn: "Venue",
        labelDv: "ތަން",
        type: "SELECT",
        required: true,
        options: "Community hall | ރަށުގެ ހޯލު\nFutsal court | ފުޓްސަލް ދަނޑު",
      },
      { id: "date", labelEn: "Date", labelDv: "ތާރީޚު", type: "DATE", required: true },
      { id: "people", labelEn: "Number of people", labelDv: "މީހުންގެ ޢަދަދު", type: "NUMBER", required: false },
    ],
  },
  "Certificates & Letters": {
    feeEn: "MVR 25",
    feeDv: "25 ރުފިޔާ",
    durationEn: "2 working days",
    durationDv: "2 ބަންދު ނޫން ދުވަސް",
    requirementsEn: [ID_CARD.en, "What the letter is for"],
    requirementsDv: [ID_CARD.dv, "ލިޔުން ބޭނުންވާ ސަބަބު"],
    documents: [],
    fields: [{ id: "letter", labelEn: "Letter or certificate needed", labelDv: "ބޭނުންވާ ލިޔުން", type: "TEXT", required: true }],
  },
};

/**
 * Fills in the details for services whose English title matches. With onlyEmpty, a service the
 * council has already edited (has a fee or duration) is left alone.
 */
export async function applyServiceDetails(prisma: PrismaClient, docIdsByFile: Record<string, number>, onlyEmpty = false) {
  for (const [titleEn, d] of Object.entries(SERVICE_DETAILS)) {
    const service = await prisma.service.findFirst({ where: { titleEn } });
    if (!service || (onlyEmpty && (service.feeEn || service.durationEn))) continue;
    await prisma.service.update({
      where: { id: service.id },
      data: {
        feeEn: d.feeEn,
        feeDv: d.feeDv,
        durationEn: d.durationEn,
        durationDv: d.durationDv,
        requirementsEn: d.requirementsEn.join("\n"),
        requirementsDv: d.requirementsDv.join("\n"),
        documentIds: d.documents
          .map((f) => docIdsByFile[f])
          .filter(Boolean)
          .join(","),
        ...(d.fields && (!onlyEmpty || service.fields === "[]")
          ? { fields: JSON.stringify(d.fields.map((f) => ({ helpEn: "", helpDv: "", options: "", maxFiles: 1, ...f }))) }
          : {}),
      },
    });
  }
}
