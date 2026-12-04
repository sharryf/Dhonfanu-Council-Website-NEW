import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { CalendarOff, Check, ChevronDown, CircleCheck, CircleX, Download, X } from "lucide-react";
import { prisma } from "@/lib/db";
import { getContext, getLocale } from "@/lib/site";
import { getDict, pick } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";
import { countVotes, meetingName, parseAttendance, parseVotes, RESULTS, VOTES } from "@/lib/meetings";
import { PageHeader } from "@/components/site/PageHeader";

type Props = { params: Promise<{ id: string }> };

/** Drafts are never returned, so they stay private. */
const getMeeting = cache(async (raw: string) => {
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id)) return null;
  return prisma.meeting.findFirst({ where: { id, published: true }, include: { decisions: { orderBy: { position: "asc" } } } });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getDict(await getLocale());
  const m = await getMeeting((await params).id);
  return { title: m ? meetingName(m, t.dir === "rtl" ? "dv" : "en") : t.decisions.title };
}

/** Council palette only; the icon and label tell the states apart. */
const RESULT_STYLE = {
  PASSED: { edge: "border-s-teal", badge: "bg-teal text-white", icon: CircleCheck },
  REJECTED: { edge: "border-s-navy", badge: "bg-navy text-white", icon: CircleX },
};
const VOTE_CHIP = { FOR: "bg-teal text-white", AGAINST: "bg-navy text-white" };
const ATTENDANCE_STYLE = {
  PRESENT: { chip: "bg-aqua-soft text-navy", icon: Check },
  ABSENT: { chip: "bg-navy text-white", icon: X },
  LEAVE: { chip: "bg-navy/5 text-navy/65", icon: CalendarOff },
};
const CHIP = "inline-flex min-w-20 justify-center rounded-full px-3 py-0.5 text-xs font-bold";

export default async function MeetingPage({ params }: Props) {
  const { locale, t } = await getContext();
  const meeting = await getMeeting((await params).id);
  if (!meeting) notFound();

  const attendance = parseAttendance(meeting.attendance);
  const present = attendance.filter((a) => a.status === "PRESENT").length;
  const title = meetingName(meeting, locale);
  // Downloads under the decisions: the decisions document first, then the minutes.
  const pdfs = [
    { url: meeting.decisionsUrl, size: meeting.decisionsSize, label: t.decisions.decisionsPdf },
    { url: meeting.minutesUrl, size: meeting.minutesSize, label: t.decisions.minutes },
  ].filter((p) => p.url);

  return (
    <>
      <PageHeader
        compact
        title={title}
        subtitle={`${formatDate(meeting.date, locale)} · ${meeting.type === "EMERGENCY" ? t.decisions.emergency : t.decisions.regular}`}
        homeLabel={t.nav.home}
        crumbs={[{ href: "/decisions", label: t.decisions.title }]}
      />
      <div className="container-page mt-8">
        <div className="mx-auto grid max-w-2xl gap-4">
          <section className="card p-5">
            <h2 className="font-bold text-navy">
              {t.decisions.attendance}{" "}
              <bdi dir="ltr" className="text-sm font-normal text-navy/55">
                {present} / {attendance.length}
              </bdi>
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {attendance.map((a, i) => {
                const style = ATTENDANCE_STYLE[a.status] ?? ATTENDANCE_STYLE.ABSENT;
                return (
                  <li key={i} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${style.chip}`}>
                    <style.icon className="size-3.5" aria-hidden="true" />
                    {pick(locale, a.nameEn, a.nameDv)}
                    {/* "Present" is shown by the tick alone; other states are also spelled out. */}
                    <span className={a.status === "PRESENT" ? "sr-only" : "font-normal"}>· {t.decisions.status[a.status]}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          {meeting.decisions.map((d) => {
            const votes = parseVotes(d.votes);
            const totals = countVotes(votes);
            const result = RESULTS.find((r) => r === d.result);
            const style = result ? RESULT_STYLE[result] : null;
            return (
              <article key={d.id} className={`card border-s-4 p-5 ${style?.edge ?? "border-s-navy/15"}`}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-navy/55">
                    {t.decisions.decision} <bdi dir="ltr">{d.position}</bdi>
                  </h2>
                  {result && style && (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${style.badge}`}>
                      <style.icon className="size-4" aria-hidden="true" />
                      {t.decisions.result[result]}
                    </span>
                  )}
                </div>
                <p dir="rtl" lang="dv" className="font-read mt-3 whitespace-pre-line text-lg leading-loose text-navy">
                  {d.summary}
                </p>
                {votes.some(Boolean) && (
                  <details className="group mt-4 border-t border-navy/10 pt-3">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 text-sm [&::-webkit-details-marker]:hidden">
                      <span className="flex flex-wrap gap-2">
                        {VOTES.map((v) => (
                          <span key={v} className="inline-flex items-center gap-2 rounded-full bg-aqua-soft px-3 py-1 text-navy">
                            {t.decisions.vote[v]}
                            <bdi dir="ltr" className="font-bold">
                              {totals[v]}
                            </bdi>
                          </span>
                        ))}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-teal">
                        {t.decisions.showVotes}
                        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                      </span>
                    </summary>
                    <ul className="mt-3 overflow-hidden rounded-xl border border-navy/10">
                      {attendance.map((a, i) => {
                        const vote = votes[i];
                        return (
                          <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm odd:bg-navy/[0.03]">
                            <span className="text-navy">{pick(locale, a.nameEn, a.nameDv)}</span>
                            <span className={`${CHIP} ${vote ? VOTE_CHIP[vote] : "bg-navy/5 text-navy/55"}`}>
                              {vote ? t.decisions.vote[vote] : a.status === "PRESENT" ? "—" : t.decisions.status[a.status]}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}

          {pdfs.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-navy">{t.decisions.documents}</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {pdfs.map((p) => (
                  <a key={p.label} href={p.url} download className="btn-primary justify-between">
                    <span className="inline-flex items-center gap-2">
                      <Download className="size-4" aria-hidden="true" />
                      {p.label}
                    </span>
                    <bdi dir="ltr" className="text-xs opacity-80">
                      PDF · {formatBytes(p.size)}
                    </bdi>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
