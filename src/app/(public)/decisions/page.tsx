import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale } from "@/lib/site";
import { getDict } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { MEETING_TYPES, meetingName, termName } from "@/lib/meetings";
import { PageHeader } from "@/components/site/PageHeader";
import { EmptyState } from "@/components/site/cards";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.decisions.title, description: t.decisions.subtitle };
}

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ term?: string; type?: string; q?: string }> }) {
  const { locale, t } = await getContext();
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 80);

  const meetings = await prisma.meeting.findMany({
    where: { published: true, ...(q ? { decisions: { some: { summary: { contains: q } } } } : {}) },
    orderBy: [{ date: "desc" }, { term: "desc" }, { number: "desc" }],
    include: { decisions: { orderBy: { position: "asc" } } },
  });
  const terms = [...new Set(meetings.map((m) => m.term).filter((n) => n > 0))].sort((a, b) => b - a);
  const term = terms.find((n) => String(n) === sp.term) ?? 0;
  const type = MEETING_TYPES.find((x) => x === sp.type) ?? "";
  const shown = meetings.filter((m) => (!term || m.term === term) && (!type || m.type === type));

  return (
    <>
      <PageHeader
        title={t.decisions.title}
        subtitle={t.decisions.subtitle}
        homeLabel={t.nav.home}
        crumbs={[{ href: "/council", label: t.nav.council }, { label: t.decisions.title }]}
      />
      <div className="container-page mt-8 grid gap-5">
        <form action="/decisions" role="search" className="card flex flex-wrap items-center gap-2 p-3">
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder={t.decisions.searchPlaceholder}
            aria-label={t.decisions.searchPlaceholder}
            className="input min-w-48 flex-1"
          />
          {terms.length > 1 && (
            <select name="term" defaultValue={term || ""} aria-label={t.decisions.term} className="input w-auto">
              <option value="">{t.decisions.allTerms}</option>
              {terms.map((n) => (
                <option key={n} value={n}>
                  {termName(n, locale)}
                </option>
              ))}
            </select>
          )}
          <select name="type" defaultValue={type} aria-label={t.decisions.allTypes} className="input w-auto">
            <option value="">{t.decisions.allTypes}</option>
            <option value="REGULAR">{t.decisions.regular}</option>
            <option value="EMERGENCY">{t.decisions.emergency}</option>
          </select>
          <button type="submit" className="btn-primary">
            <Search className="size-4" aria-hidden="true" />
            {t.common.search}
          </button>
        </form>

        {shown.length === 0 ? (
          <EmptyState text={t.common.noResults} />
        ) : (
          <ul className="grid gap-3">
            {shown.map((m) => {
              const matches = q ? m.decisions.filter((d) => d.summary.includes(q)) : [];
              return (
                <li key={m.id}>
                  <Link href={`/decisions/${m.id}`} className="card block p-5 hover:ring-1 hover:ring-teal">
                    <p className="flex flex-wrap items-center gap-2 font-bold text-navy">
                      <bdi>{meetingName(m, locale)}</bdi>
                      {m.type === "EMERGENCY" && <span className="badge-navy">{t.decisions.emergencyBadge}</span>}
                    </p>
                    <p className="font-sub mt-1 text-sm text-navy/60">
                      {formatDate(m.date, locale)} · {t.decisions.count}: <bdi dir="ltr">{m.decisions.length}</bdi>
                    </p>
                    {matches.map((d) => (
                      <p key={d.id} dir="rtl" lang="dv" className="mt-2 border-t border-navy/5 pt-2 text-sm text-navy/75">
                        {d.summary}
                      </p>
                    ))}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
