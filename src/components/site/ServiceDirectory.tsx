"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Clock, ExternalLink, Search, Wallet, X } from "lucide-react";
import { Icon } from "@/components/Icon";
import { searchText } from "@/lib/search-text";
import type { Dict } from "@/lib/i18n";

export type DirectoryService = {
  id: number;
  title: string;
  description: string;
  icon: string;
  fee: string;
  duration: string;
  /** Filter tab: null = Other services */
  categoryId: number | null;
  category: string;
  categoryOrder: number;
  popular: boolean;
  /** Both languages as searchText(), so search works whichever script is typed. */
  haystack: string;
  /** apply = has its own request form, link = sends people to another site, closed = not taking requests */
  mode: "apply" | "link" | "closed";
};

type Labels = Pick<
  Dict["services"],
  | "all"
  | "searchLabel"
  | "searchPlaceholder"
  | "popular"
  | "otherServices"
  | "noResults"
  | "clearSearch"
  | "applyOnline"
  | "external"
  | "notAccepting"
  | "seeDetails"
>;

const NONE = "none";

function ServiceCard({ s, t }: { s: DirectoryService; t: Labels }) {
  const closed = s.mode === "closed";
  return (
    <li id={`service-${s.id}`} className="scroll-mt-32">
      <Link
        href={`/services/${s.id}`}
        className={`card group flex h-full flex-col gap-2.5 border border-transparent p-4 transition hover:-translate-y-0.5 hover:border-teal hover:shadow-lift motion-reduce:hover:translate-y-0 ${closed ? "opacity-80" : ""}`}
      >
        <span className="flex items-center gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-white ${closed ? "bg-navy" : "bg-teal"}`}>
            <Icon name={s.icon} className="size-5" />
          </span>
          <h3 className="min-w-0 flex-1 text-base font-bold text-navy" dir="auto">
            {s.title}
          </h3>
          <ArrowRight className="size-4 shrink-0 text-navy/30 transition group-hover:text-teal rtl:rotate-180" aria-hidden="true" />
        </span>
        {s.description && (
          <p className="line-clamp-2 flex-1 text-sm text-navy/65" dir="auto">
            {s.description}
          </p>
        )}
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-navy/5 pt-2.5 text-xs text-navy/60">
          {s.duration && (
            <span className="flex items-center gap-1.5" dir="auto">
              <Clock className="size-3.5 text-teal" aria-hidden="true" />
              {s.duration}
            </span>
          )}
          {s.fee && (
            <span className="flex items-center gap-1.5" dir="auto">
              <Wallet className="size-3.5 text-teal" aria-hidden="true" />
              {s.fee}
            </span>
          )}
          {!s.duration && !s.fee && <span>{t.seeDetails}</span>}
          <span
            className={`${closed ? "badge-muted" : s.mode === "link" ? "badge-aqua" : "badge-teal"} ms-auto inline-flex items-center gap-1`}
          >
            {s.mode === "link" && <ExternalLink className="size-3" aria-hidden="true" />}
            {closed ? t.notAccepting : s.mode === "link" ? t.external : t.applyOnline}
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The Services list, laid out like Downloads: a "most used" row, then search and category tabs over one grid.
 */
export function ServiceDirectory({ services, intro, t }: { services: DirectoryService[]; intro?: string; t: Labels }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");

  const tabs = useMemo(() => {
    const seen = new Map<string, { label: string; order: number }>();
    for (const s of services) {
      const key = s.categoryId === null ? NONE : String(s.categoryId);
      if (!seen.has(key)) seen.set(key, { label: s.category || "", order: s.categoryId === null ? Infinity : s.categoryOrder });
    }
    // No category set on any service: no tabs, just the search and the grid.
    if (seen.size === 1 && seen.has(NONE)) return [];
    const named = [...seen.entries()].sort((x, y) => x[1].order - y[1].order);
    return [{ key: "ALL", label: t.all }, ...named.map(([key, v]) => ({ key, label: key === NONE ? t.otherServices : v.label }))];
  }, [services, t.all, t.otherServices]);

  const keyOf = (s: DirectoryService) => (s.categoryId === null ? NONE : String(s.categoryId));
  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: services.length };
    for (const s of services) map[keyOf(s)] = (map[keyOf(s)] ?? 0) + 1;
    return map;
  }, [services]);

  const visible = useMemo(() => {
    const words = searchText(query).split(" ").filter(Boolean);
    return services.filter((s) => (category === "ALL" || keyOf(s) === category) && words.every((w) => s.haystack.includes(` ${w}`)));
  }, [services, category, query]);

  const popular = services.filter((s) => s.popular);
  // The row is a shortcut for people who just arrived; once they search or filter it steps aside.
  const showPopular = popular.length > 0 && !query && category === "ALL";

  return (
    <div className="grid gap-6">
      {intro && (
        <p className="max-w-3xl text-sm text-navy/75 sm:text-base" dir="auto">
          {intro}
        </p>
      )}

      {showPopular && (
        <section aria-labelledby="popular-heading">
          <h2 id="popular-heading" className="mb-2 text-sm font-semibold text-navy/65">
            {t.popular}
          </h2>
          <ul className="flex flex-wrap gap-2.5">
            {popular.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/services/${s.id}`}
                  className="flex items-center gap-2 rounded-full bg-aqua-soft px-4 py-2 text-sm font-semibold text-navy ring-1 ring-teal/25 transition hover:bg-aqua hover:ring-teal"
                >
                  <Icon name={s.icon} className="size-4 text-teal" />
                  <span dir="auto">{s.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card grid gap-3 p-3">
        <div role="search" className="relative">
          <label htmlFor="service-search" className="sr-only">
            {t.searchLabel}
          </label>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-teal" aria-hidden="true" />
          <input
            id="service-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            autoComplete="off"
            className="input py-3 ps-11 pe-10 text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t.clearSearch}
              className="absolute end-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-navy/50 hover:bg-aqua-soft hover:text-navy"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {tabs.length > 0 && (
          <div role="tablist" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((tab) => {
              const selected = tab.key === category;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setCategory(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                    selected ? "bg-teal text-white" : "text-navy/70 hover:bg-aqua-soft hover:text-navy"
                  }`}
                >
                  {tab.label}
                  <bdi dir="ltr" className={`rounded-full px-1.5 text-[11px] ${selected ? "bg-white/20" : "bg-canvas text-navy/60"}`}>
                    {counts[tab.key] ?? 0}
                  </bdi>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div aria-live="polite">
        {visible.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-navy/70">{t.noResults}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("ALL");
              }}
              className="btn-outline mt-4"
            >
              {t.clearSearch}
            </button>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((s) => (
              <ServiceCard key={s.id} s={s} t={t} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
