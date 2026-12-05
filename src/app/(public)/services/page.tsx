import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Search, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale, getPageContent } from "@/lib/site";
import { getDict, pick } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/site/PageHeader";
import { EmptyState } from "@/components/site/cards";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.services.title, description: t.services.subtitle };
}

export default async function ServicesPage() {
  const { locale, t } = await getContext();
  const [services, intro] = await Promise.all([
    prisma.service.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    getPageContent("services.intro"),
  ]);
  const introText = pick(locale, intro?.bodyEn, intro?.bodyDv);

  const steps = [
    { title: t.services.step1Title, text: t.services.step1Text },
    { title: t.services.step2Title, text: t.services.step2Text },
    { title: t.services.step3Title, text: t.services.step3Text },
  ];

  return (
    <>
      <PageHeader title={t.services.title} subtitle={t.services.subtitle} homeLabel={t.nav.home} crumbs={[{ label: t.nav.services }]} />
      <div className="container-page mt-8 grid gap-10">
        {introText && (
          <p className="max-w-3xl text-base text-navy/75" dir="auto">
            {introText}
          </p>
        )}

        {services.length === 0 ? (
          <EmptyState text={t.services.empty} />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => {
              const fee = pick(locale, s.feeEn, s.feeDv);
              const duration = pick(locale, s.durationEn, s.durationDv);
              const closed = !s.linkUrl && !s.accepting;
              return (
                <li key={s.id} id={`service-${s.id}`} className="scroll-mt-32">
                  <Link
                    href={`/services/${s.id}`}
                    className={`card group flex h-full flex-col border border-transparent p-6 transition hover:-translate-y-0.5 hover:border-teal hover:shadow-lift motion-reduce:hover:translate-y-0 ${closed ? "opacity-80" : ""}`}
                  >
                    <span className="mb-4 flex items-start justify-between gap-3">
                      <span className={`flex size-12 items-center justify-center rounded-xl text-white ${closed ? "bg-navy" : "bg-teal"}`}>
                        <Icon name={s.icon} className="size-6" />
                      </span>
                      {closed && <span className="badge-muted">{t.services.notAccepting}</span>}
                    </span>
                    <h2 className="text-lg font-bold text-navy" dir="auto">
                      {pick(locale, s.titleEn, s.titleDv)}
                    </h2>
                    <p className="mt-1.5 flex-1 text-sm text-navy/65" dir="auto">
                      {pick(locale, s.descriptionEn, s.descriptionDv)}
                    </p>
                    {(fee || duration) && (
                      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy/60">
                        {duration && (
                          <span className="flex items-center gap-1.5" dir="auto">
                            <Clock className="size-3.5 text-teal" aria-hidden="true" />
                            {duration}
                          </span>
                        )}
                        {fee && (
                          <span className="flex items-center gap-1.5" dir="auto">
                            <Wallet className="size-3.5 text-teal" aria-hidden="true" />
                            {fee}
                          </span>
                        )}
                      </p>
                    )}
                    <span className="btn-outline mt-5 self-start group-hover:border-teal group-hover:text-teal">
                      {closed || s.linkUrl ? t.services.view : t.services.apply}
                      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <div className="card -mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
          <Search className="hidden size-5 shrink-0 text-teal sm:block" aria-hidden="true" />
          <p className="flex-1 text-sm text-navy">{t.services.trackPrompt}</p>
          <Link href="/services/track" className="btn-outline">
            {t.services.trackLink}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>

        <section className="navy-pattern rounded-2xl p-6 text-white sm:p-10" aria-labelledby="how-heading">
          <h2 id="how-heading" className="text-2xl font-bold">
            {t.services.howTitle}
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal text-base font-bold">
                  <bdi dir="ltr">{i + 1}</bdi>
                </span>
                <div>
                  <h3 className="font-bold">{step.title}</h3>
                  <p className="mt-1 text-sm text-white/75">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
