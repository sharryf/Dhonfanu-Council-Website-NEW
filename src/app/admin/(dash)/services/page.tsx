import Link from "next/link";
import { Search, Tags } from "lucide-react";
import { prisma } from "@/lib/db";
import { Icon } from "@/components/Icon";
import { ConfirmForm } from "@/components/admin/ActionForm";
import { AdminHeader, EditLink, EmptyRow, Flash, Pill } from "@/components/admin/ui";
import { deleteService } from "../../actions";

export const metadata = { title: "E-Services" };

export default async function ServicesAdmin({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const [all, categories] = await Promise.all([
    prisma.service.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }], include: { category: true } }),
    prisma.serviceCategory.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const countOf = (id: number | null) => all.filter((s) => s.categoryId === id).length;
  // The tab is "all", "none" (no category) or a category id; anything else falls back to all.
  const picked = categories.find((c) => String(c.id) === sp.category)?.id;
  const filter = sp.category === "none" ? "none" : picked !== undefined ? String(picked) : "all";
  const q = (sp.q ?? "").trim().slice(0, 80).toLowerCase();
  const items = all
    .filter((s) => filter === "all" || (filter === "none" ? s.categoryId === null : s.categoryId === picked))
    .filter(
      (s) =>
        !q ||
        [s.titleEn, s.titleDv, s.descriptionEn, s.descriptionDv, s.category?.nameEn, s.category?.nameDv].some((v) =>
          v?.toLowerCase().includes(q),
        ),
    );
  const link = (category: string) => {
    const params = new URLSearchParams();
    if (category !== "all") params.set("category", category);
    if (q) params.set("q", q);
    return `/admin/services${params.size ? `?${params}` : ""}`;
  };
  const tabs = [
    { key: "all", label: "All", count: all.length },
    ...categories.map((c) => ({ key: String(c.id), label: c.nameEn, count: countOf(c.id) })),
    ...(categories.length > 0 && countOf(null) > 0 ? [{ key: "none", label: "Other services", count: countOf(null) }] : []),
  ];

  return (
    <>
      <AdminHeader
        title="E-Services"
        description="Service cards on the E-Services page and the quick-action pills on the home page."
        newHref="/admin/services/new"
        newLabel="Add service"
      />
      <Link href="/admin/services/categories" className="btn-outline mb-5 px-3 py-2">
        <Tags className="size-4" aria-hidden="true" />
        Manage categories
      </Link>
      <Flash saved={sp.saved} deleted={sp.deleted} />
      <form method="get" action="/admin/services" role="search" className="mb-4 flex max-w-xl gap-2">
        {filter !== "all" && <input type="hidden" name="category" value={filter} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-teal" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search services by name or description"
            aria-label="Search services"
            className="input ps-10"
          />
        </div>
        <button type="submit" className="btn-outline px-4 py-2">
          Search
        </button>
        {q && (
          <Link href={filter === "all" ? "/admin/services" : `/admin/services?category=${filter}`} className="btn-ghost px-3 py-2">
            Clear
          </Link>
        )}
      </form>
      {categories.length > 0 && (
        <nav
          aria-label="Filter by category"
          className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={link(t.key)}
              aria-current={t.key === filter ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
                t.key === filter ? "bg-teal text-white" : "bg-white text-navy/70 ring-1 ring-navy/10 hover:bg-aqua-soft"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-xs ${t.key === filter ? "bg-white/20" : "bg-canvas"}`}>{t.count}</span>
            </Link>
          ))}
        </nav>
      )}
      {items.length === 0 ? (
        <EmptyRow text={all.length === 0 ? "No services yet." : q ? `No services match "${sp.q}".` : "No services in this category."} />
      ) : (
        <ul className="grid gap-2">
          {items.map((s) => (
            <li key={s.id} className="card flex items-center gap-4 p-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
                <Icon name={s.icon} className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Pill tone={s.active ? "teal" : "muted"}>{s.active ? "Active" : "Hidden"}</Pill>
                  {s.featured && <Pill tone="aqua">Home page pill</Pill>}
                  {s.category && <Pill tone="navy">{s.category.nameEn}</Pill>}
                  <Pill>order {s.order}</Pill>
                </div>
                <p className="truncate font-semibold text-navy" dir="auto">
                  {s.titleEn || s.titleDv}
                </p>
                <p className="truncate text-xs text-navy/55">
                  {s.linkUrl ? `Links to ${s.linkUrl}` : s.accepting ? "Online request form" : "Not accepting requests"}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <EditLink href={`/admin/services/${s.id}`} />
                <ConfirmForm action={deleteService} id={s.id} iconOnly />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
