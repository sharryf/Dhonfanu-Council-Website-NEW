import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { getNewsCategories } from "@/lib/news-categories";
import { ActionForm } from "@/components/admin/ActionForm";
import { Select, TextInput } from "@/components/admin/fields";
import { AdminHeader, Flash, Pill } from "@/components/admin/ui";
import { deleteNewsCategory, saveNewsCategory } from "../../../actions";

export const metadata = { title: "News categories" };

export default async function NewsCategoriesAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const sp = await searchParams;
  const [cats, counts] = await Promise.all([getNewsCategories(), prisma.news.groupBy({ by: ["category"], _count: { _all: true } })]);
  const countOf = (key: string) => counts.find((c) => c.category === key)?._count._all ?? 0;

  return (
    <>
      <AdminHeader
        title="News categories"
        description="The labels on news articles and the filter tabs on the News page. Renaming a category updates every article in it."
        backHref="/admin/news"
      />
      <Flash deleted={sp.deleted} />

      <div className="grid gap-6">
        <section className="card p-5">
          <h2 className="mb-3 font-bold text-navy">Add category</h2>
          <ActionForm action={saveNewsCategory} submitLabel="Add category" inline resetOnSave className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Name (English)" name="nameEn" placeholder="Sports" required />
              <TextInput label="Name (ދިވެހި)" name="nameDv" dv />
            </div>
          </ActionForm>
        </section>

        <section>
          <h2 className="mb-3 font-bold text-navy">
            Categories <span className="font-normal text-navy/45">({cats.length})</span>
          </h2>
          <ul className="grid gap-3">
            {cats.map((c) => {
              const used = countOf(c.key);
              const others = cats.filter((o) => o.id !== c.id);
              return (
                <li key={c.id} className="card p-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{c.nameEn}</span>
                    {c.nameDv && (
                      <span lang="dv" dir="rtl" className="text-navy/70">
                        {c.nameDv}
                      </span>
                    )}
                    <Pill tone={used ? "teal" : "muted"}>
                      {used} article{used === 1 ? "" : "s"}
                    </Pill>
                  </div>

                  <ActionForm action={saveNewsCategory} submitLabel="Save" inline className="grid gap-3">
                    <input type="hidden" name="id" value={c.id} />
                    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_7rem]">
                      <TextInput label="Name (English)" name="nameEn" defaultValue={c.nameEn} required />
                      <TextInput label="Name (ދިވެހި)" name="nameDv" defaultValue={c.nameDv} dv />
                      <TextInput label="Order" name="order" type="number" defaultValue={c.order} hint="Lower first" />
                    </div>
                  </ActionForm>

                  {others.length > 0 && (
                    <details className="mt-4">
                      <summary className="btn-ghost inline-flex cursor-pointer list-none px-3 py-1.5 text-danger [&::-webkit-details-marker]:hidden">
                        <Trash2 className="size-4" aria-hidden="true" />
                        Remove category
                      </summary>
                      <div className="mt-3 rounded-xl bg-aqua-soft p-4">
                        <ActionForm action={deleteNewsCategory} submitLabel="Remove category" inline className="grid gap-3">
                          <input type="hidden" name="id" value={c.id} />
                          {used > 0 ? (
                            <div className="max-w-sm">
                              <Select
                                label={`Move its ${used} article${used === 1 ? "" : "s"} to`}
                                name="moveTo"
                                defaultValue=""
                                options={[{ value: "", label: "Choose a category…" }, ...others.map((o) => ({ value: o.key, label: o.nameEn }))]}
                              />
                            </div>
                          ) : (
                            <p className="text-sm text-navy/65">No articles use this category.</p>
                          )}
                        </ActionForm>
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
