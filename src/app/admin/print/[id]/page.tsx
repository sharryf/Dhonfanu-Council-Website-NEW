import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { getDict, isLocale, pick, type Locale } from "@/lib/i18n";
import { formatDateTime } from "@/lib/format";
import { parseAnswers } from "@/lib/form-fields";
import { PrintButton } from "@/components/admin/PrintButton";

export const metadata = { title: "Print request" };

const LABELS = {
  en: {
    request: "Request",
    reference: "Reference",
    received: "Received",
    applicant: "Applicant",
    details: "Details",
    office: "Office use",
    receivedBy: "Received by",
    decision: "Decision",
    signature: "Signature",
    date: "Date",
  },
  dv: {
    request: "އެދުން",
    reference: "ރިފަރެންސް",
    received: "ލިބުނު ތާރީޚު",
    applicant: "އެދުނު ފަރާތް",
    details: "ތަފްޞީލު",
    office: "އޮފީހުގެ ބޭނުމަށް",
    receivedBy: "ބަލައިގަތީ",
    decision: "ނިންމުން",
    signature: "ސޮއި",
    date: "ތާރީޚު",
  },
};

/** A4 sheet for one citizen request, in the language it was sent in. */
export default async function PrintRequest({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number.parseInt((await params).id, 10);
  const item = Number.isInteger(id) ? await prisma.submission.findUnique({ where: { id }, include: { service: true } }) : null;
  if (!item) notFound();

  const site = await getSite();
  const locale: Locale = isLocale(item.locale) ? item.locale : "dv";
  const t = getDict(locale);
  const l = LABELS[locale];
  const dv = locale === "dv";

  const applicant = [
    [t.contact.name, item.name, "auto"],
    [t.contact.phone, item.phone, "ltr"],
    [t.contact.email, item.email, "ltr"],
  ].filter(([, value]) => value);
  const details = [
    ...(item.subject ? [{ label: t.contact.subject, value: item.subject }] : []),
    ...parseAnswers(item.answers).map((a) => ({ label: pick(locale, a.labelEn, a.labelDv), value: dv ? a.dv : a.en })),
    ...(item.message ? [{ label: t.contact.message, value: item.message }] : []),
  ];

  const row = "grid grid-cols-[12rem_1fr] gap-3 border-b border-navy/15 py-2";

  return (
    <div className="mx-auto max-w-3xl p-4 print:max-w-none print:p-0">
      <style>{`@page { size: A4; margin: 15mm; } @media print { body { background: #fff; } }`}</style>
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <article
        dir={dv ? "rtl" : "ltr"}
        lang={locale}
        className="rounded-xl bg-white p-8 text-sm text-navy shadow-card print:rounded-none print:p-0 print:shadow-none"
        style={dv ? { fontFamily: "var(--font-thaana)", lineHeight: 1.9 } : undefined}
      >
        <header className="flex items-center gap-4 border-b-2 border-teal pb-4">
          <img src={site.logoUrl || "/images/logo.svg"} alt="" className="size-16 object-contain" />
          <div>
            <p className="text-xl font-bold">{pick(locale, site.councilNameEn, site.councilNameDv)}</p>
            <p className="text-navy/65">{pick(locale, site.addressEn, site.addressDv)}</p>
          </div>
        </header>

        <h1 className="mt-5 text-lg font-bold" dir="auto">
          {item.service ? pick(locale, item.service.titleEn, item.service.titleDv) : t.contact.types[item.type as keyof typeof t.contact.types] || l.request}
        </h1>
        <p className="text-navy/65">
          {l.reference}: <bdi dir="ltr">{item.reference}</bdi> · {l.received}: {formatDateTime(item.createdAt, locale)}
        </p>

        <h2 className="mt-5 font-bold text-teal">{l.applicant}</h2>
        <dl>
          {applicant.map(([label, value, dir]) => (
            <div key={label} className={row}>
              <dt className="text-navy/65">{label}</dt>
              <dd className="font-semibold">
                <bdi dir={dir as "auto" | "ltr"}>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>

        {details.length > 0 && (
          <>
            <h2 className="mt-5 font-bold text-teal">{l.details}</h2>
            <dl>
              {details.map((d, i) => (
                <div key={i} className={`${row} break-inside-avoid`}>
                  <dt className="text-navy/65">{d.label}</dt>
                  {/* bdi keeps Latin values readable without moving them across the sheet. */}
                  <dd className="whitespace-pre-line break-words font-semibold">
                    <bdi>{d.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}

        <section className="mt-8 break-inside-avoid rounded-lg border border-navy/40 p-4">
          <h2 className="font-bold">{l.office}</h2>
          {[l.receivedBy, l.decision, l.signature, l.date].map((label) => (
            <div key={label} className="mt-6 flex items-end gap-3">
              <span className="w-32 shrink-0">{label}</span>
              <span className="flex-1 border-b border-dotted border-navy/60" />
            </div>
          ))}
        </section>
      </article>
    </div>
  );
}
