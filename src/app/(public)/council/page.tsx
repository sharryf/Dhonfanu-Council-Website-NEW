import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown, Compass, Lightbulb } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale, getPageContent } from "@/lib/site";
import { getDict, pick } from "@/lib/i18n";
import { termStartYear } from "@/lib/terms";
import { PageHeader } from "@/components/site/PageHeader";
import { EmptyState, MemberCard, PastMemberCard } from "@/components/site/cards";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.council.title, description: t.council.subtitle };
}

export default async function CouncilPage() {
  const { locale, t } = await getContext();
  const [members, mission, vision] = await Promise.all([
    prisma.member.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    getPageContent("council.mission"),
    getPageContent("council.vision"),
  ]);

  const council = members.filter((m) => m.group === "COUNCIL");
  const wdc = members.filter((m) => m.group === "WDC");
  const admin = members.filter((m) => m.group === "ADMIN");
  const [president, ...councillors] = council;

  // Past councillors grouped by term, newest term first (by the first year in the term text).
  const termMap = new Map<string, typeof members>();
  for (const m of members.filter((m) => m.group === "PAST" || m.group === "PAST_WDC")) {
    const key = m.term.trim();
    termMap.set(key, [...(termMap.get(key) ?? []), m]);
  }
  const pastTerms = [...termMap.entries()].sort((a, b) => termStartYear(b[0]) - termStartYear(a[0]));

  const statements = [
    { icon: Compass, label: t.council.mission, content: mission },
    { icon: Lightbulb, label: t.council.vision, content: vision },
  ].filter((s) => s.content && pick(locale, s.content.bodyEn, s.content.bodyDv));

  const groups = [
    { id: "wdc", title: t.council.wdc, hint: t.council.wdcHint, list: wdc },
    { id: "secretariat", title: t.council.admin, hint: t.council.adminHint, list: admin },
  ].filter((g) => g.list.length > 0);

  return (
    <>
      <PageHeader title={t.council.title} subtitle={t.council.subtitle} homeLabel={t.nav.home} crumbs={[{ label: t.nav.council }]} />
      <div className="container-page mt-8 grid gap-12">
        {statements.length > 0 && (
          <section className="grid gap-5 md:grid-cols-2">
            {statements.map((s) => (
              <div key={s.label} className="card border-s-4 border-teal p-6">
                <div className="mb-2 flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-aqua-soft text-teal">
                    <s.icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-bold text-navy">{s.label}</h2>
                </div>
                <p className="text-sm text-navy/75 sm:text-base" dir="auto">
                  {pick(locale, s.content?.bodyEn, s.content?.bodyDv)}
                </p>
              </div>
            ))}
          </section>
        )}

        <Link href="/decisions" className="btn-primary justify-self-start">
          {t.decisions.title}
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>

        {/* Council hierarchy: president first, then the other members */}
        <section aria-labelledby="council-heading">
          <h2 id="council-heading" className="section-title">
            {t.council.councillors}
          </h2>
          <p className="mb-6 mt-1 text-sm text-navy/60">{t.council.councillorsHint}</p>
          {!president ? (
            <EmptyState text={t.common.noResults} />
          ) : (
            <div className="grid gap-5">
              <div className="mx-auto w-full max-w-2xl">
                <MemberCard member={president} locale={locale} t={t} featured />
              </div>
              {councillors.length > 0 && (
                <>
                  <div className="mx-auto h-6 w-px bg-aqua" aria-hidden="true" />
                  <div className="mx-auto -mt-5 flex w-full max-w-4xl flex-wrap justify-center gap-5 [&>*]:w-full sm:[&>*]:w-[calc(50%-0.625rem)] lg:[&>*]:w-[calc(33.333%-0.84rem)]">
                    {councillors.map((m) => (
                      <MemberCard key={m.id} member={m} locale={locale} t={t} />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`${g.id}-heading`}>
            <h2 id={`${g.id}-heading`} className="section-title">
              {g.title}
            </h2>
            <p className="mb-6 mt-1 text-sm text-navy/60">{g.hint}</p>
            <div className="flex flex-wrap justify-center gap-5 [&>*]:w-full sm:[&>*]:w-[calc(50%-0.625rem)] lg:[&>*]:w-[calc(25%-0.9375rem)]">
              {g.list.map((m) => (
                <MemberCard key={m.id} member={m} locale={locale} t={t} />
              ))}
            </div>
          </section>
        ))}

        {pastTerms.length > 0 && (
          <section aria-labelledby="past-heading">
            <h2 id="past-heading" className="section-title">
              {t.council.pastTerms}
            </h2>
            <p className="mb-6 mt-1 text-sm text-navy/60">{t.council.pastTermsHint}</p>
            <div className="grid gap-3">
              {pastTerms.map(([term, list], i) => (
                <details key={term} open={i === 0} className="card group overflow-hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-bold text-navy sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span>
                      {t.council.term}: <bdi dir="ltr">{term || "—"}</bdi>
                    </span>
                    <ChevronDown className="size-5 text-teal transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="grid gap-5 border-t border-navy/5 p-4 sm:px-6">
                    {[
                      { id: "PAST", title: t.council.councillors },
                      { id: "PAST_WDC", title: t.council.wdc },
                    ].map((sub) => {
                      const people = list.filter((m) => m.group === sub.id);
                      if (people.length === 0) return null;
                      return (
                        <div key={sub.id}>
                          <h3 className="mb-2 text-sm font-bold text-teal">{sub.title}</h3>
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {people.map((m) => (
                              <PastMemberCard key={m.id} member={m} locale={locale} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
