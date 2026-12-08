import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getDict, isLocale, pick, type Locale } from "@/lib/i18n";
import { parseAnswers } from "@/lib/form-fields";
import { PrintSheet } from "@/components/admin/PrintSheet";

export const metadata = { title: "Print service request" };

/** A4 sheet for one service request, in the language it was sent in. */
export default async function PrintServiceRequest({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("inbox", "view");
  const id = Number.parseInt((await params).id, 10);
  const item = Number.isInteger(id) ? await prisma.serviceRequest.findUnique({ where: { id }, include: { files: { orderBy: { id: "asc" } } } }) : null;
  if (!item) notFound();

  const locale: Locale = isLocale(item.locale) ? item.locale : "dv";
  const r = getDict(locale).request;
  const dv = locale === "dv";

  return (
    <PrintSheet
      locale={locale}
      title={pick(locale, item.serviceTitleEn, item.serviceTitleDv)}
      reference={item.reference}
      createdAt={item.createdAt}
      applicant={[
        { label: r.name, value: item.name },
        { label: r.nationalId, value: item.nationalId, ltr: true },
        { label: r.phone, value: item.phone, ltr: true },
        { label: r.email, value: item.email, ltr: true },
        { label: r.address, value: item.address },
      ]}
      details={[
        ...parseAnswers(item.answers).map((a) => ({ label: pick(locale, a.labelEn, a.labelDv), value: dv ? a.dv : a.en })),
        ...(item.files.length ? [{ label: pick(locale, "Attached documents", "ގުޅިފައިވާ ލިޔުންތައް"), value: item.files.map((f) => f.name).join("\n") }] : []),
        { label: r.message, value: item.message },
      ]}
    />
  );
}
