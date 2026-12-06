import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale, getPageContent } from "@/lib/site";
import { getDict, pick } from "@/lib/i18n";
import { searchText } from "@/lib/search-text";
import { ServiceDirectory } from "@/components/site/ServiceDirectory";
import { PageHeader } from "@/components/site/PageHeader";
import { EmptyState } from "@/components/site/cards";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.services.title, description: t.services.subtitle };
}

export default async function ServicesPage() {
  const { locale, t } = await getContext();
  const [services, intro] = await Promise.all([
    prisma.service.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { id: "asc" }], include: { category: true } }),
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
      <PageHeader
        title={t.services.title}
        subtitle={t.services.subtitle}
        homeLabel={t.nav.home}
        crumbs={[{ label: t.nav.services }]}
        slim
      />
      <div className="container-page mt-8 grid gap-10">
        {services.length === 0 ? (
          <EmptyState text={t.services.empty} />
        ) : (
          <ServiceDirectory
            intro={introText}
            t={t.services}
            services={services.map((s) => ({
              id: s.id,
              title: pick(locale, s.titleEn, s.titleDv),
              description: pick(locale, s.descriptionEn, s.descriptionDv),
              icon: s.icon,
              fee: pick(locale, s.feeEn, s.feeDv),
              duration: pick(locale, s.durationEn, s.durationDv),
              categoryId: s.categoryId,
              category: s.category ? pick(locale, s.category.nameEn, s.category.nameDv) : "",
              categoryOrder: s.category?.order ?? 0,
              popular: s.popular,
              haystack: searchText(
                [s.titleEn, s.titleDv, s.descriptionEn, s.descriptionDv, s.category?.nameEn, s.category?.nameDv].join(" "),
              ),
              mode: s.linkUrl ? "link" : s.accepting ? "apply" : "closed",
            }))}
          />
        )}

        <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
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
