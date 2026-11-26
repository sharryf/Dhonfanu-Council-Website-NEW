import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale } from "@/lib/site";
import { getDict } from "@/lib/i18n";
import { formatDate, toDateInput } from "@/lib/format";
import { PageHeader } from "@/components/site/PageHeader";
import { EmptyState } from "@/components/site/cards";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDict(await getLocale());
  return { title: t.decisions.title, description: t.decisions.subtitle };
}

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ year?: string; q?: string }> }) {
  const { locale, t } = await getContext();
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 80);

  const meetings = await prisma.meeting.findMany({
    where: { published: true, ...(q ? { decisions: { some: { summary: { contains: q } } } } : {}) },
    orderBy: [{ date: "desc" }, { number: "desc" }],
    include: { decisions: { orderBy: { position: "asc" } } },
  });
  const yearOf = (d: Date) => toDateInput(d).slice(0, 4);
  const years = [...new Set(meetings.map((m) => yearOf(m.date)))];
  const year = years.includes(sp.year ?? "") ? sp.year! : "";
  const shown = year ? meetings.filter((m) => yearOf(m.date) === year) : meetings;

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
          <select name="year" defaultValue={year} aria-label={t.decisions.year} className="input w-auto">
            <option value="">{t.decisions.allYears}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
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
                    <p className="font-bold text-navy">
                      <bdi>{m.title || `${t.decisions.meeting} ${m.number}`}</bdi>
                      {m.type === "EMERGENCY" && <span className="badge-navy ms-2">{t.decisions.emergency}</span>}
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
