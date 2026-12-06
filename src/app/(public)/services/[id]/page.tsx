import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, Clock, Download, ExternalLink, Info, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale } from "@/lib/site";
import { pick } from "@/lib/i18n";
import { formatBytes } from "@/lib/format";
import { parseFields, parseOptions } from "@/lib/form-fields";
import { lines, parseIds } from "@/lib/requests";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/site/PageHeader";
import { ServiceRequestForm } from "@/components/site/ServiceRequestForm";

type Props = { params: Promise<{ id: string }> };

async function load(idParam: string) {
  const id = Number.parseInt(idParam, 10);
  if (!Number.isInteger(id) || id < 1) return null;
  return prisma.service.findFirst({ where: { id, active: true } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await load((await params).id);
  if (!item) return {};
  const locale = await getLocale();
  return { title: pick(locale, item.titleEn, item.titleDv), description: pick(locale, item.descriptionEn, item.descriptionDv) };
}

/** One council service: what it is, the fee, how long it takes, what to have ready — and the form to request it. */
export default async function ServicePage({ params }: Props) {
  const service = await load((await params).id);
  if (!service) notFound();
  const { locale, t } = await getContext();
  const r = t.request;

  const title = pick(locale, service.titleEn, service.titleDv);
  const fee = pick(locale, service.feeEn, service.feeDv);
  const duration = pick(locale, service.durationEn, service.durationDv);
  const requirements = lines(pick(locale, service.requirementsEn, service.requirementsDv));
  const docIds = parseIds(service.documentIds);
  const documents = docIds.length
    ? (await prisma.document.findMany({ where: { id: { in: docIds }, published: true, fileUrl: { not: "" } } })).sort(
        (a, b) => docIds.indexOf(a.id) - docIds.indexOf(b.id),
      )
    : [];
  const external = /^https?:\/\//.test(service.linkUrl);

  const fields = parseFields(service.fields).map((f) => ({
    id: f.id,
    type: f.type,
    required: f.required,
    label: pick(locale, f.labelEn, f.labelDv),
    help: pick(locale, f.helpEn, f.helpDv),
    options: parseOptions(f.options).map((o) => pick(locale, o.en, o.dv)),
    maxFiles: f.maxFiles,
  }));

  return (
    <>
      <PageHeader title={title} homeLabel={t.nav.home} crumbs={[{ href: "/services", label: t.nav.services }, { label: title }]} />
      <div className="container-page mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <aside className="card grid gap-6 p-6 lg:sticky lg:top-28">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
              <Icon name={service.icon} className="size-6" />
            </span>
            <p className="text-sm leading-relaxed text-navy/75" dir="auto">
              {pick(locale, service.descriptionEn, service.descriptionDv)}
            </p>
          </div>

          {(fee || duration) && (
            <dl className="grid grid-cols-2 gap-3">
              {fee && (
                <div className="rounded-xl bg-aqua-soft p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-navy/60">
                    <Wallet className="size-3.5" aria-hidden="true" />
                    {r.fee}
                  </dt>
                  <dd className="mt-0.5 font-bold text-navy" dir="auto">
                    {fee}
                  </dd>
                </div>
              )}
              {duration && (
                <div className="rounded-xl bg-aqua-soft p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-navy/60">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {r.duration}
                  </dt>
                  <dd className="mt-0.5 font-bold text-navy" dir="auto">
                    {duration}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {requirements.length > 0 && (
            <section aria-labelledby="needs-heading">
              <h2 id="needs-heading" className="mb-2 font-bold text-navy">
                {r.requirements}
              </h2>
              <ul className="grid gap-2">
                {requirements.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-navy/80" dir="auto">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {documents.length > 0 && (
            <section aria-labelledby="forms-heading">
              <h2 id="forms-heading" className="mb-2 font-bold text-navy">
                {r.relatedForms}
              </h2>
              <ul className="grid gap-2">
                {documents.map((d) => (
                  <li key={d.id}>
                    <a
                      href={d.fileUrl}
                      download
                      className="group flex items-center gap-3 rounded-xl bg-canvas p-2.5 transition-colors hover:bg-aqua-soft"
                    >
                      <span className="flex h-10 w-8 shrink-0 items-end justify-center rounded-md bg-navy pb-1 text-[9px] font-bold text-aqua">
                        {(d.fileType || "file").slice(0, 4).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                          {pick(locale, d.titleEn, d.titleDv)}
                        </span>
                        <bdi dir="ltr" className="block text-xs text-navy/50">
                          {formatBytes(d.fileSize)}
                        </bdi>
                      </span>
                      <Download className="size-4 shrink-0 text-teal" aria-hidden="true" />
                      <span className="sr-only">{t.common.download}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        {service.linkUrl ? (
          <div className="card grid justify-items-start gap-4 p-6 sm:p-8">
            <p className="flex items-center gap-2 text-navy/75">
              <Info className="size-5 shrink-0 text-teal" aria-hidden="true" />
              {external ? r.external : pick(locale, service.descriptionEn, service.descriptionDv)}
            </p>
            <a
              href={service.linkUrl}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="btn-primary px-6 py-3"
            >
              {r.openLink}
              {external && <ExternalLink className="size-4" aria-hidden="true" />}
            </a>
          </div>
        ) : service.accepting ? (
          <ServiceRequestForm t={r} serviceId={service.id} askNationalId={service.askNationalId} fields={fields} />
        ) : (
          <div className="card flex items-start gap-3 p-6 sm:p-8">
            <Info className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden="true" />
            <p className="text-navy/75">{r.closed}</p>
          </div>
        )}
      </div>
    </>
  );
}
