import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { meetingName } from "@/lib/meetings";
import { ConfirmForm } from "@/components/admin/ActionForm";
import { AdminHeader, EditLink, EmptyRow, Flash, Pill } from "@/components/admin/ui";
import { deleteMeeting } from "../../actions";

export const metadata = { title: "Meetings & decisions" };

export default async function MeetingsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const meetings = await prisma.meeting.findMany({
    orderBy: [{ date: "desc" }, { term: "desc" }, { number: "desc" }],
    include: { _count: { select: { decisions: true } } },
  });

  return (
    <>
      <AdminHeader title="Meetings & decisions" description="Official council meetings, their decisions, votes and minutes." newHref="/admin/decisions/new" newLabel="Add meeting" />
      <Flash {...sp} />
      {meetings.length === 0 ? (
        <EmptyRow text="No meetings added yet." />
      ) : (
        <ul className="grid gap-2">
          {meetings.map((m) => (
            <li key={m.id} className="card flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p dir="rtl" lang="dv" className="text-left font-semibold text-navy">
                  {meetingName(m, "dv")}
                </p>
                <p className="text-xs text-navy/55">
                  {meetingName(m, "en")} · {formatDate(m.date, "en")}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-navy/55">
                  <Pill tone={m.published ? "teal" : "muted"}>{m.published ? "Published" : "Draft"}</Pill>
                  {m.type === "EMERGENCY" && <Pill tone="navy">Emergency</Pill>}
                  {m._count.decisions} decision(s) · decisions PDF {m.decisionsUrl ? "attached" : "missing"} · minutes {m.minutesUrl ? "attached" : "missing"}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <EditLink href={`/admin/decisions/${m.id}`} />
                <ConfirmForm action={deleteMeeting} id={m.id} iconOnly confirmText="Delete this meeting with its decisions, votes and minutes? This cannot be undone." />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
