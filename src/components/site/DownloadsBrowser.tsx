"use client";

import { useMemo, useState } from "react";
import { Download, Eye, Pin, Search, X } from "lucide-react";
import { MAX_PINNED_DOCUMENTS } from "@/lib/constants";
import { searchText } from "@/lib/search-text";

export type DownloadItem = {
  id: number;
  category: string;
  categoryLabel: string;
  title: string;
  /** Both languages, keywords and file name as searchText(), so search works whichever script is typed. */
  haystack: string;
  description: string;
  fileUrl: string;
  fileType: string;
  fileSize: string;
  year: number | null;
  date: string;
  pinned: boolean;
};

type Labels = {
  searchPlaceholder: string;
  empty: string;
  documents: string;
  download: string;
  view: string;
  clear: string;
  popular: string;
  year: string;
  allYears: string;
};

/**
 * The document repository: popular forms first, then instant search, year and category filters over a
 * compact list. Choosing a category updates the address so the view can be shared.
 * Items arrive newest first.
 */
export function DownloadsBrowser({
  items,
  tabs,
  initialCategory,
  labels,
}: {
  items: DownloadItem[];
  tabs: { key: string; label: string }[];
  initialCategory: string;
  labels: Labels;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("ALL");

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: items.length };
    for (const item of items) map[item.category] = (map[item.category] ?? 0) + 1;
    return map;
  }, [items]);

  const years = useMemo(() => [...new Set(items.map((i) => i.year).filter((y): y is number => y !== null))].sort((a, b) => b - a), [items]);

  const visible = useMemo(() => {
    const words = searchText(query).split(" ").filter(Boolean);
    return items.filter(
      (item) =>
        (category === "ALL" || item.category === category) &&
        (year === "ALL" || String(item.year) === year) &&
        words.every((w) => item.haystack.includes(` ${w}`)),
    );
  }, [items, category, year, query]);

  const pinned = items.filter((i) => i.pinned).slice(0, MAX_PINNED_DOCUMENTS);
  // The strip is a shortcut for people who just arrived; once they search or filter it steps aside.
  const showPinned = pinned.length > 0 && !query && category === "ALL" && year === "ALL";

  function chooseCategory(key: string) {
    setCategory(key);
    const url = new URL(window.location.href);
    if (key === "ALL") url.searchParams.delete("category");
    else url.searchParams.set("category", key);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="grid gap-5">
      {showPinned && (
        <section aria-labelledby="popular-heading">
          <h2 id="popular-heading" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-navy/65">
            <Pin className="size-4 text-teal" aria-hidden="true" />
            {labels.popular}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {pinned.map((item) => (
              <li key={item.id}>
                <a
                  href={item.fileUrl}
                  download
                  className="card group flex items-center gap-3 border border-transparent p-3 transition hover:-translate-y-0.5 hover:border-teal motion-reduce:hover:translate-y-0"
                >
                  <FileTile type={item.fileType} small />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                      {item.title}
                    </span>
                    <bdi dir="ltr" className="block text-xs text-navy/50">
                      {item.fileSize}
                    </bdi>
                  </span>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-aqua-soft text-teal transition group-hover:bg-teal group-hover:text-white">
                    <Download className="size-4" aria-hidden="true" />
                    <span className="sr-only">{labels.download}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card grid gap-3 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-teal" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchPlaceholder}
              className="input py-3 ps-11 pe-10 text-base [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={labels.clear}
                className="absolute end-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-navy/50 hover:bg-aqua-soft hover:text-navy"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {years.length > 1 && (
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label={labels.year} className="input py-3 sm:w-40">
              <option value="ALL">{labels.allYears}</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          )}
        </div>
        <div role="tablist" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs
            .filter((tab) => tab.key === "ALL" || counts[tab.key])
            .map((tab) => {
              const selected = tab.key === category;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => chooseCategory(tab.key)}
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
      </div>

      <p className="text-sm text-navy/60" aria-live="polite">
        <bdi dir="ltr">{visible.length}</bdi> {labels.documents}
      </p>

      {visible.length === 0 ? (
        <div className="card px-6 py-12 text-center text-sm text-navy/55">{labels.empty}</div>
      ) : (
        <ul className="card divide-y divide-navy/[0.07] overflow-hidden">
          {visible.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 p-4 transition-colors hover:bg-aqua-soft/40 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                <FileTile type={item.fileType} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {/* Inside a category tab the tab already says it. */}
                    {category === "ALL" && <span className="badge-aqua">{item.categoryLabel}</span>}
                    <h3 className="font-bold text-navy" dir="auto">
                      {item.title}
                    </h3>
                  </div>
                  {item.description && (
                    <p className="mt-0.5 text-sm text-navy/65" dir="auto">
                      {item.description}
                    </p>
                  )}
                  <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs text-navy/50">
                    <span>{item.date}</span>
                    {item.fileSize && (
                      <>
                        <span aria-hidden="true">·</span>
                        <bdi dir="ltr">{item.fileSize}</bdi>
                      </>
                    )}
                    {item.year && (
                      <>
                        <span aria-hidden="true">·</span>
                        <bdi dir="ltr">{item.year}</bdi>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 sm:shrink-0 [&>a]:flex-1 [&>a]:justify-center sm:[&>a]:flex-none">
                {/* Only PDFs open in the browser; Word and Excel files would just download again. */}
                {item.fileType === "pdf" && (
                  <a href={item.fileUrl} target="_blank" rel="noopener" className="btn-outline px-3 py-2">
                    <Eye className="size-4" aria-hidden="true" />
                    {labels.view}
                  </a>
                )}
                <a href={item.fileUrl} download className="btn-primary px-3 py-2">
                  <Download className="size-4" aria-hidden="true" />
                  {labels.download}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A small page with the file type written on it, coloured by type so PDFs, Word and Excel files stand apart. */
function FileTile({ type, small = false }: { type: string; small?: boolean }) {
  const t = type.toLowerCase();
  const label = t.startsWith("doc") ? "DOC" : t.startsWith("xls") ? "XLS" : t.slice(0, 4).toUpperCase() || "FILE";
  const colour =
    t === "pdf"
      ? "bg-navy text-aqua"
      : t.startsWith("doc")
        ? "bg-teal text-white"
        : t.startsWith("xls")
          ? "bg-aqua text-navy"
          : "bg-aqua-soft text-teal";
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-end justify-center overflow-hidden rounded-lg pb-1.5 font-bold tracking-wide ${colour} ${
        small ? "h-11 w-9 text-[10px]" : "h-12 w-10 text-[11px]"
      }`}
    >
      {/* Folded corner */}
      <span className="absolute end-0 top-0 size-3 rounded-es-md bg-white/30" />
      {label}
    </span>
  );
}
