import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { AdminHeader } from "@/components/admin/ui";
import { ServiceForm } from "../form";

export const metadata = { title: "Edit service" };

export default async function EditService({ params }: { params: Promise<{ id: string }> }) {
  const id = Number.parseInt((await params).id, 10);
  const [item, documents, categories] = await Promise.all([
    Number.isInteger(id) ? prisma.service.findUnique({ where: { id } }) : null,
    prisma.document.findMany({
      orderBy: [{ category: "asc" }, { titleEn: "asc" }],
      select: { id: true, titleEn: true, titleDv: true, category: true },
    }),
    prisma.serviceCategory.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }], select: { id: true, nameEn: true } }),
  ]);
  if (!item) notFound();
  return (
    <>
      <AdminHeader title="Edit service" backHref="/admin/services" />
      <ServiceForm item={item} documents={documents} categories={categories} />
    </>
  );
}
