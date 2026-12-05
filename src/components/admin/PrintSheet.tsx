import { getSite } from "@/lib/site";
import { pick, type Locale } from "@/lib/i18n";
import { formatDateTime } from "@/lib/format";
import { PrintButton } from "@/components/admin/PrintButton";

const LABELS = {
  en: {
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

type Row = { label: string; value: string; ltr?: boolean };

/** A4 sheet for one citizen message or service request, in the language it was sent in. */
export async function PrintSheet({
  locale,
  title,
  reference,
  createdAt,
  applicant,
  details,
}: {
  locale: Locale;
  title: string;
  reference: string;
  createdAt: Date;
  applicant: Row[];
  details: Row[];
}) {
  const site = await getSite();
  const l = LABELS[locale];
  const dv = locale === "dv";
  const row = "grid grid-cols-[12rem_1fr] gap-3 border-b border-navy/15 py-2";
  const shown = (rows: Row[]) => rows.filter((r) => r.value);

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
          {title}
        </h1>
        <p className="text-navy/65">
          {l.reference}: <bdi dir="ltr">{reference}</bdi> · {l.received}: {formatDateTime(createdAt, locale)}
        </p>

        <h2 className="mt-5 font-bold text-teal">{l.applicant}</h2>
        <dl>
          {shown(applicant).map((r) => (
            <div key={r.label} className={row}>
              <dt className="text-navy/65">{r.label}</dt>
              <dd className="font-semibold">
                <bdi dir={r.ltr ? "ltr" : "auto"}>{r.value}</bdi>
              </dd>
            </div>
          ))}
        </dl>

        {shown(details).length > 0 && (
          <>
            <h2 className="mt-5 font-bold text-teal">{l.details}</h2>
            <dl>
              {shown(details).map((d, i) => (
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
