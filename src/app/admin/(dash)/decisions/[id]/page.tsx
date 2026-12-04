import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/format";
import { meetingName, parseAttendance, parseVotes } from "@/lib/meetings";
import { AdminHeader, Flash } from "@/components/admin/ui";
import { MeetingForm } from "@/components/admin/MeetingForm";
import { saveMeeting } from "../../../actions";

export const metadata = { title: "Edit meeting" };

export default async function EditMeeting({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const id = Number.parseInt((await params).id, 10);
  const item = Number.isInteger(id)
    ? await prisma.meeting.findUnique({ where: { id }, include: { decisions: { orderBy: { position: "asc" } } } })
    : null;
  if (!item) notFound();

  return (
    <>
      <AdminHeader title={meetingName(item, "en")} backHref="/admin/decisions" />
      <Flash saved={(await searchParams).saved} />
      <MeetingForm
        key={item.id}
        action={saveMeeting}
        meeting={{
          id: item.id,
          term: item.term,
          number: item.number,
          date: toDateInput(item.date),
          type: item.type,
          title: item.title,
          published: item.published,
          minutesUrl: item.minutesUrl,
          decisionsUrl: item.decisionsUrl,
          attendance: parseAttendance(item.attendance),
          decisions: item.decisions.map((d) => ({ summary: d.summary, result: d.result, votes: parseVotes(d.votes) })),
        }}
      />
    </>
  );
}
