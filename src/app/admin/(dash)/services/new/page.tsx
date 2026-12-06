import { prisma } from "@/lib/db";
import { AdminHeader } from "@/components/admin/ui";
import { ServiceForm } from "../form";

export const metadata = { title: "Add service" };

export default async function NewService() {
  const categories = await prisma.serviceCategory.findMany({
    orderBy: [{ order: "asc" }, { id: "asc" }],
    select: { id: true, nameEn: true },
  });
  const documents = await prisma.document.findMany({
    orderBy: [{ category: "asc" }, { titleEn: "asc" }],
    select: { id: true, titleEn: true, titleDv: true, category: true },
  });
  return (
    <>
      <AdminHeader title="Add service" backHref="/admin/services" />
      <ServiceForm documents={documents} categories={categories} />
    </>
  );
}
