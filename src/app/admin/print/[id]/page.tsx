import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getDict, isLocale, pick, type Locale } from "@/lib/i18n";
import { parseAnswers } from "@/lib/form-fields";
import { PrintSheet } from "@/components/admin/PrintSheet";

export const metadata = { title: "Print message" };

/** A4 sheet for one Citizen inbox message. */
export default async function PrintMessage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content", "view");
  const id = Number.parseInt((await params).id, 10);
  const item = Number.isInteger(id) ? await prisma.submission.findUnique({ where: { id }, include: { service: true } }) : null;
  if (!item) notFound();

  const locale: Locale = isLocale(item.locale) ? item.locale : "dv";
  const t = getDict(locale);
  const dv = locale === "dv";

  return (
    <PrintSheet
      locale={locale}
      title={
        item.service
          ? pick(locale, item.service.titleEn, item.service.titleDv)
          : t.contact.types[item.type as keyof typeof t.contact.types] || t.contact.formTitle
      }
      reference={item.reference}
      createdAt={item.createdAt}
      applicant={[
        { label: t.contact.name, value: item.name },
        { label: t.contact.phone, value: item.phone, ltr: true },
        { label: t.contact.email, value: item.email, ltr: true },
      ]}
      details={[
        { label: t.contact.subject, value: item.subject },
        ...parseAnswers(item.answers).map((a) => ({ label: pick(locale, a.labelEn, a.labelDv), value: dv ? a.dv : a.en })),
        { label: t.contact.message, value: item.message },
      ]}
    />
  );
}
