import Link from "next/link";
import { FileText, Pin, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatBytes, formatDate } from "@/lib/format";
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_LABELS, MAX_PINNED_DOCUMENTS, oneOf } from "@/lib/constants";
import { ConfirmForm } from "@/components/admin/ActionForm";
import { AdminHeader, EditLink, EmptyRow, Flash, Pill } from "@/components/admin/ui";
import { deleteDocument, togglePinDocument } from "../../actions";

export const metadata = { title: "Downloads" };

function link(category: string, q: string) {
  const params = new URLSearchParams();
  if (category !== "ALL") params.set("category", category);
  if (q) params.set("q", q);
  return `/admin/documents${params.size ? `?${params}` : ""}`;
}

export default async function DocumentsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const category = oneOf(["ALL", ...DOCUMENT_CATEGORIES] as const, sp.category, "ALL");
  const q = (sp.q ?? "").trim().slice(0, 80);
  // Every word typed must appear in the title, description, keywords, file name or year.
  const words = q.split(/\s+/).filter(Boolean);
  const search = words.map((w) => ({
    OR: [
      { titleEn: { contains: w } },
      { titleDv: { contains: w } },
      { descriptionEn: { contains: w } },
      { descriptionDv: { contains: w } },
      { keywords: { contains: w } },
      { fileName: { contains: w } },
      ...(/^\d{4}$/.test(w) ? [{ year: Number(w) }] : []),
    ],
  }));
  const [items, grouped, pinnedCount] = await Promise.all([
    // Latest upload first
    prisma.document.findMany({
      where: { ...(category === "ALL" ? {} : { category }), ...(search.length ? { AND: search } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    prisma.document.groupBy({ by: ["category"], _count: true }),
    prisma.document.count({ where: { pinned: true, published: true } }),
  ]);
  const counts = new Map(grouped.map((g) => [g.category, g._count]));
  const tabs = [
    { key: "ALL", label: "All", count: grouped.reduce((n, g) => n + g._count, 0) },
    ...DOCUMENT_CATEGORIES.map((c) => ({ key: c, label: DOCUMENT_CATEGORY_LABELS[c], count: counts.get(c) ?? 0 })),
  ];

  return (
    <>
      <AdminHeader
        title="Downloads & publications"
        description="Forms, regulations, policies, budget, plans and reports. The latest upload is listed first."
        newHref="/admin/documents/new"
        newLabel="Upload document"
      />
      <Flash {...sp} />

      <form method="get" action="/admin/documents" role="search" className="mb-4 flex max-w-xl gap-2">
        {category !== "ALL" && <input type="hidden" name="category" value={category} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-teal" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by title, keyword, file name or year"
            aria-label="Search documents"
            className="input ps-10"
          />
        </div>
        <button type="submit" className="btn-outline px-4 py-2">
          Search
        </button>
        {q && (
          <Link href={link(category, "")} className="btn-ghost px-3 py-2">
            Clear
          </Link>
        )}
      </form>

      <nav
        aria-label="Filter by category"
        className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={link(t.key, q)}
            aria-current={t.key === category ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              t.key === category ? "bg-teal text-white" : "bg-white text-navy/70 ring-1 ring-navy/10 hover:bg-aqua-soft"
            }`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-xs ${t.key === category ? "bg-white/20" : "bg-canvas"}`}>{t.count}</span>
          </Link>
        ))}
      </nav>

      {pinnedCount > MAX_PINNED_DOCUMENTS && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-aqua-soft px-4 py-3 text-sm text-navy">
          <Pin className="size-4 shrink-0 text-teal" aria-hidden="true" />
          {pinnedCount} documents are pinned, but Popular forms shows only the {MAX_PINNED_DOCUMENTS} newest. Unpin the ones you no longer
          need.
        </p>
      )}

      {items.length === 0 ? (
        <EmptyRow
          text={q ? `No documents match "${q}".` : category === "ALL" ? "No documents uploaded yet." : "No documents in this category yet."}
        />
      ) : (
        <ul className="grid gap-2">
          {items.map((d) => (
            <li key={d.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-aqua-soft text-teal">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Pill tone="aqua">{DOCUMENT_CATEGORY_LABELS[oneOf(DOCUMENT_CATEGORIES, d.category, "OTHER")]}</Pill>
                  <Pill tone="navy">{(d.fileType || "file").toUpperCase()}</Pill>
                  {d.fileSize > 0 && <Pill>{formatBytes(d.fileSize)}</Pill>}
                  {d.pinned && <Pill tone="aqua">Pinned</Pill>}
                  {!d.published && <Pill>Hidden</Pill>}
                </div>
                <p className="truncate font-semibold text-navy" dir="auto">
                  {d.titleEn || d.titleDv}
                </p>
                <p className="text-xs text-navy/55">
                  {formatDate(d.publishedAt, "en")}
                  {d.year && ` · ${d.year}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <form action={togglePinDocument}>
                  <input type="hidden" name="id" value={d.id} />
                  <button
                    type="submit"
                    aria-pressed={d.pinned}
                    aria-label={d.pinned ? "Unpin from Popular forms" : "Pin to Popular forms"}
                    title={d.pinned ? "Unpin from Popular forms" : "Pin to Popular forms"}
                    className={`px-2.5 py-2 ${d.pinned ? "btn-primary" : "btn-outline"}`}
                  >
                    <Pin className="size-4" fill={d.pinned ? "currentColor" : "none"} aria-hidden="true" />
                  </button>
                </form>
                <EditLink href={`/admin/documents/${d.id}`} />
                <ConfirmForm action={deleteDocument} id={d.id} iconOnly />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
