import { prisma } from "@/lib/db";
import { ActionForm, ConfirmForm } from "@/components/admin/ActionForm";
import { TextInput } from "@/components/admin/fields";
import { AdminHeader, Flash, Pill } from "@/components/admin/ui";
import { deleteServiceCategory, saveServiceCategory } from "../../../actions";

export const metadata = { title: "Service categories" };

export default async function ServiceCategoriesAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const sp = await searchParams;
  const cats = await prisma.serviceCategory.findMany({
    orderBy: [{ order: "asc" }, { id: "asc" }],
    include: { _count: { select: { services: true } } },
  });

  return (
    <>
      <AdminHeader
        title="Service categories"
        description="The filter tabs on the E-Services page. Pick a category on each service. Renaming a category updates every service in it."
        backHref="/admin/services"
      />
      <Flash deleted={sp.deleted} />

      <div className="grid gap-6">
        <section className="card p-5">
          <h2 className="mb-3 font-bold text-navy">Add category</h2>
          <ActionForm action={saveServiceCategory} submitLabel="Add category" inline resetOnSave className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Name (English)" name="nameEn" placeholder="Permits & land" required />
              <TextInput label="Name (ދިވެހި)" name="nameDv" dv />
            </div>
          </ActionForm>
        </section>

        <section>
          <h2 className="mb-3 font-bold text-navy">
            Categories <span className="font-normal text-navy/45">({cats.length})</span>
          </h2>
          {cats.length === 0 ? (
            <p className="card p-5 text-sm text-navy/60">
              No categories yet. Until you add some, the E-Services page shows one list without filter tabs.
            </p>
          ) : (
            <ul className="grid gap-3">
              {cats.map((c) => (
                <li key={c.id} className="card p-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{c.nameEn}</span>
                    {c.nameDv && (
                      <span lang="dv" dir="rtl" className="text-navy/70">
                        {c.nameDv}
                      </span>
                    )}
                    <Pill tone={c._count.services ? "teal" : "muted"}>
                      {c._count.services} service{c._count.services === 1 ? "" : "s"}
                    </Pill>
                  </div>
                  <ActionForm action={saveServiceCategory} submitLabel="Save" inline className="grid gap-3">
                    <input type="hidden" name="id" value={c.id} />
                    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_7rem]">
                      <TextInput label="Name (English)" name="nameEn" defaultValue={c.nameEn} required />
                      <TextInput label="Name (ދިވެހި)" name="nameDv" defaultValue={c.nameDv} dv />
                      <TextInput label="Order" name="order" type="number" defaultValue={c.order} hint="Lower first" />
                    </div>
                  </ActionForm>
                  <div className="mt-4 flex items-center gap-3">
                    <ConfirmForm
                      action={deleteServiceCategory}
                      id={c.id}
                      label="Remove category"
                      confirmText={
                        c._count.services
                          ? `Remove "${c.nameEn}"? Its ${c._count.services} service(s) are kept and move to "Other services".`
                          : `Remove "${c.nameEn}"?`
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
