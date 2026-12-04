import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/format";
import { getSite } from "@/lib/site";
import { AdminHeader } from "@/components/admin/ui";
import { MeetingForm } from "@/components/admin/MeetingForm";
import { saveMeeting } from "../../../actions";

export const metadata = { title: "Add meeting" };

export default async function NewMeeting() {
  const [council, highest, site] = await Promise.all([
    prisma.member.findMany({ where: { group: "COUNCIL" }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.meeting.groupBy({ by: ["term", "type"], _max: { number: true } }),
    getSite(),
  ]);
  // Highest number so far for each term and type; the form suggests the next one.
  const lastNumbers = Object.fromEntries(highest.map((h) => [`${h.term}:${h.type}`, h._max.number ?? 0]));
  const term = site.councilTerm;

  return (
    <>
      <AdminHeader title="Add meeting" backHref="/admin/decisions" />
      <MeetingForm
        action={saveMeeting}
        lastNumbers={lastNumbers}
        meeting={{
          term,
          number: (lastNumbers[`${term}:REGULAR`] ?? 0) + 1,
          date: toDateInput(new Date()),
          type: "REGULAR",
          title: "",
          published: false,
          minutesUrl: "",
          decisionsUrl: "",
          attendance: council.map((m) => ({ nameEn: m.nameEn, nameDv: m.nameDv, status: "PRESENT" as const })),
          decisions: [{ summary: "", result: "", votes: [] }],
        }}
      />
    </>
  );
}
