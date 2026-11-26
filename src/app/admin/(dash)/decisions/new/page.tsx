import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/format";
import { AdminHeader } from "@/components/admin/ui";
import { MeetingForm } from "@/components/admin/MeetingForm";
import { saveMeeting } from "../../../actions";

export const metadata = { title: "Add meeting" };

export default async function NewMeeting() {
  const [council, last] = await Promise.all([
    prisma.member.findMany({ where: { group: "COUNCIL" }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.meeting.findFirst({ orderBy: [{ date: "desc" }, { number: "desc" }] }),
  ]);
  const today = toDateInput(new Date());
  // Numbering suggestion restarts with a new year; staff can change it.
  const sameYear = last && toDateInput(last.date).slice(0, 4) === today.slice(0, 4);

  return (
    <>
      <AdminHeader title="Add meeting" backHref="/admin/decisions" />
      <MeetingForm
        action={saveMeeting}
        meeting={{
          number: sameYear ? last.number + 1 : 1,
          date: today,
          type: "REGULAR",
          title: "",
          published: false,
          minutesUrl: "",
          attendance: council.map((m) => ({ nameEn: m.nameEn, nameDv: m.nameDv, status: "PRESENT" as const })),
          decisions: [{ summary: "", result: "", votes: [] }],
        }}
      />
    </>
  );
}
