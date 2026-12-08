import Link from "next/link";
import { CircleCheck, ClipboardList, FileText, Inbox, Megaphone, Newspaper, Plus, TriangleAlert, Zap } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import {
  REQUEST_STATUSES,
  REQUEST_STATUS_LABELS,
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABELS,
  SUBMISSION_TYPES,
  SUBMISSION_TYPE_LABELS,
  SUBMISSION_WAITING_DAYS,
  oneOf,
} from "@/lib/constants";
import { requireAdmin } from "@/lib/auth";
import { allows, type Area } from "@/lib/roles";
import { AdminHeader, Pill } from "@/components/admin/ui";

export const metadata = { title: "Dashboard" };

const DAY = 24 * 60 * 60 * 1000;
const OPEN = ["NEW", "IN_PROGRESS"];

type Attention = {
  key: string;
  kind: "Request" | "Message" | "Announcement";
  title: string;
  sub: string;
  href: string;
  urgent: boolean;
  when: string;
  /** Sort key within a group: older first */
  order: number;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const admin = await requireAdmin();
  const denied = (await searchParams).denied;
  const sees = (area: Area) => allows(admin.rights, area, "view");
  const nowDate = new Date();
  const now = nowDate.getTime();
  const lateBefore = new Date(now - SUBMISSION_WAITING_DAYS * DAY);
  const soon = new Date(now + SUBMISSION_WAITING_DAYS * DAY);

  const [
    openRequests,
    newRequests,
    lateRequests,
    openMessages,
    newMessages,
    lateMessages,
    announcements,
    openDeadlines,
    news,
    drafts,
    documents,
    services,
    recentMessages,
    recentRequests,
    waitingRequests,
    waitingMessages,
    closing,
  ] = await Promise.all([
    prisma.serviceRequest.count({ where: { status: { in: OPEN } } }),
    prisma.serviceRequest.count({ where: { status: "NEW" } }),
    prisma.serviceRequest.count({ where: { status: { in: OPEN }, createdAt: { lt: lateBefore } } }),
    prisma.submission.count({ where: { status: { in: OPEN } } }),
    prisma.submission.count({ where: { status: "NEW" } }),
    prisma.submission.count({ where: { status: { in: OPEN }, createdAt: { lt: lateBefore } } }),
    prisma.announcement.count(),
    prisma.announcement.count({ where: { published: true, deadline: { gte: nowDate } } }),
    prisma.news.count({ where: { published: true } }),
    prisma.news.count({ where: { published: false } }),
    prisma.document.count(),
    prisma.service.count({ where: { active: true } }),
    prisma.submission.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.serviceRequest.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.serviceRequest.findMany({ where: { status: { in: OPEN } }, orderBy: { createdAt: "asc" }, take: 8 }),
    prisma.submission.findMany({ where: { status: { in: OPEN } }, orderBy: { createdAt: "asc" }, take: 8 }),
    prisma.announcement.findMany({
      where: { published: true, deadline: { gte: nowDate, lte: soon } },
      orderBy: { deadline: "asc" },
      take: 5,
    }),
  ]);

  const cards = [
    {
      area: "inbox" as Area,
      href: "/admin/requests",
      icon: ClipboardList,
      label: "Open service requests",
      value: openRequests,
      note: `${newRequests} new${lateRequests ? ` · ${lateRequests} waiting over ${SUBMISSION_WAITING_DAYS} days` : ""}`,
      highlight: openRequests > 0,
      warn: lateRequests > 0,
    },
    {
      area: "inbox" as Area,
      href: "/admin/submissions",
      icon: Inbox,
      label: "Open citizen messages",
      value: openMessages,
      note: `${newMessages} new${lateMessages ? ` · ${lateMessages} waiting over ${SUBMISSION_WAITING_DAYS} days` : ""}`,
      highlight: openMessages > 0,
      warn: lateMessages > 0,
    },
    {
      area: "content" as Area,
      href: "/admin/announcements",
      icon: Megaphone,
      label: "Announcements",
      value: announcements,
      note: `${openDeadlines} open for submission`,
      highlight: false,
      warn: false,
    },
  ].filter((c) => sees(c.area));

  // What needs a person today: items waiting too long first, then notices about to close, then the rest of the open work.
  const attention: Attention[] = [
    ...waitingRequests.map((r): Attention => {
      const days = Math.floor((now - r.createdAt.getTime()) / DAY);
      return {
        key: `r${r.id}`,
        kind: "Request",
        title: r.serviceTitleEn || r.serviceTitleDv,
        sub: `${r.reference} · ${r.name}`,
        href: `/admin/requests?status=ALL#r-${r.id}`,
        urgent: days >= SUBMISSION_WAITING_DAYS,
        when: days >= 1 ? `Waiting ${plural(days, "day")}` : r.status === "NEW" ? "New today" : "In progress",
        order: -r.createdAt.getTime(),
      };
    }),
    ...waitingMessages.map((m): Attention => {
      const days = Math.floor((now - m.createdAt.getTime()) / DAY);
      return {
        key: `m${m.id}`,
        kind: "Message",
        title: m.subject || m.message.slice(0, 80),
        sub: `${m.reference} · ${m.name}`,
        href: `/admin/submissions?status=ALL#m-${m.id}`,
        urgent: days >= SUBMISSION_WAITING_DAYS,
        when: days >= 1 ? `Waiting ${plural(days, "day")}` : m.status === "NEW" ? "New today" : "In progress",
        order: -m.createdAt.getTime(),
      };
    }),
    ...closing.map((a): Attention => {
      const days = Math.ceil(((a.deadline?.getTime() ?? now) - now) / DAY);
      return {
        key: `a${a.id}`,
        kind: "Announcement",
        title: a.titleEn || a.titleDv,
        sub: a.refNumber || "Open for submission",
        href: `/admin/announcements/${a.id}`,
        urgent: days <= 3,
        when: days <= 0 ? "Closes today" : `Closes in ${plural(days, "day")}`,
        order: a.deadline?.getTime() ?? 0,
      };
    }),
  ]
    .filter((a) => sees(a.kind === "Announcement" ? "content" : "inbox"))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.order - b.order)
    .slice(0, 8);

  const content = [
    { area: "content" as Area, href: "/admin/news", icon: Newspaper, label: "Published news", value: news, note: `${drafts} draft${drafts === 1 ? "" : "s"}` },
    { area: "content" as Area, href: "/admin/documents", icon: FileText, label: "Downloads", value: documents, note: "forms and publications" },
    { area: "setup" as Area, href: "/admin/services", icon: Zap, label: "Active e-services", value: services, note: "shown on the site" },
  ].filter((c) => sees(c.area));

  const quick = [
    { area: "content" as Area, href: "/admin/announcements/new", label: "New announcement" },
    { area: "content" as Area, href: "/admin/news/new", label: "New news article" },
    { area: "content" as Area, href: "/admin/documents/new", label: "Upload document" },
    { area: "content" as Area, href: "/admin/ticker", label: "Edit notice ticker" },
  ].filter((q) => allows(admin.rights, q.area, "write"));

  const kindTone = { Request: "teal", Message: "navy", Announcement: "aqua" } as const;

  return (
    <>
      <AdminHeader title="Dashboard" description="Everything on the public portal can be changed from here. Changes go live immediately." />
      {denied && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger">
          <TriangleAlert className="size-4" aria-hidden="true" />
          Your role does not allow that. Ask an administrator if you need access.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className={`card flex items-center gap-4 p-5 transition-shadow hover:shadow-lift ${c.highlight ? "ring-2 ring-teal" : ""}`}
            >
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${c.highlight ? "bg-teal text-white" : "bg-aqua-soft text-teal"}`}
              >
                <c.icon className="size-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-2xl font-extrabold text-navy">{c.value}</span>
                <span className="block text-sm font-semibold text-navy">{c.label}</span>
                <span className={`block text-xs ${c.warn ? "font-semibold text-danger" : "text-navy/55"}`}>{c.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_16rem]">
        <section className="card overflow-hidden" aria-labelledby="attention-heading">
          <div className="border-b border-navy/5 px-5 py-4">
            <h2 id="attention-heading" className="font-bold text-navy">
              Needs attention
            </h2>
          </div>
          {attention.length === 0 ? (
            <p className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-navy/60">
              <CircleCheck className="size-5 text-teal" aria-hidden="true" />
              All caught up. Nothing is waiting.
            </p>
          ) : (
            <ul className="divide-y divide-navy/5">
              {attention.map((a) => (
                <li key={a.key}>
                  <Link href={a.href} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-aqua-soft/50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                        {a.title}
                      </span>
                      <span className="block truncate text-xs text-navy/55" dir="auto">
                        {a.sub}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Pill tone={kindTone[a.kind]}>{a.kind}</Pill>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          a.urgent ? "bg-danger/10 text-danger" : "bg-canvas text-navy/60"
                        }`}
                      >
                        {a.urgent && <TriangleAlert className="size-3" aria-hidden="true" />}
                        {a.when}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {quick.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 font-bold text-navy">Quick actions</h2>
          <ul className="grid gap-2">
            {quick.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="btn-outline w-full justify-start">
                  <Plus className="size-4 text-teal" aria-hidden="true" />
                  {q.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        )}
      </div>

      {sees("inbox") && (
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-navy/5 px-5 py-4">
            <h2 className="font-bold text-navy">Latest service requests</h2>
            <Link href="/admin/requests" className="text-sm font-semibold text-teal hover:underline">
              Open requests
            </Link>
          </div>
          {recentRequests.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-navy/55">No requests yet.</p>
          ) : (
            <ul className="divide-y divide-navy/5">
              {recentRequests.map((r) => {
                const st = oneOf(REQUEST_STATUSES, r.status, "NEW");
                return (
                  <li key={r.id}>
                    <Link
                      href={`/admin/requests?status=ALL#r-${r.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-aqua-soft/50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                          {r.serviceTitleEn || r.serviceTitleDv}
                        </span>
                        <span className="block truncate text-xs text-navy/55">
                          {r.reference} · <span dir="auto">{r.name}</span> · {formatDateTime(r.createdAt, "en")}
                        </span>
                      </span>
                      <Pill tone={st === "NEW" ? "teal" : st === "IN_PROGRESS" ? "aqua" : st === "REJECTED" ? "navy" : "muted"}>
                        {REQUEST_STATUS_LABELS[st]}
                      </Pill>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-navy/5 px-5 py-4">
            <h2 className="font-bold text-navy">Latest citizen messages</h2>
            <Link href="/admin/submissions" className="text-sm font-semibold text-teal hover:underline">
              Open inbox
            </Link>
          </div>
          {recentMessages.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-navy/55">No messages yet.</p>
          ) : (
            <ul className="divide-y divide-navy/5">
              {recentMessages.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/admin/submissions?status=ALL#m-${s.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-aqua-soft/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                        {s.subject || s.message}
                      </span>
                      <span className="block truncate text-xs text-navy/55">
                        {s.reference} · <span dir="auto">{s.name}</span> · {formatDateTime(s.createdAt, "en")}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-1.5">
                      <Pill>{SUBMISSION_TYPE_LABELS[oneOf(SUBMISSION_TYPES, s.type, "INQUIRY")]}</Pill>
                      <Pill tone={s.status === "NEW" ? "teal" : s.status === "IN_PROGRESS" ? "aqua" : "muted"}>
                        {SUBMISSION_STATUS_LABELS[oneOf(SUBMISSION_STATUSES, s.status, "NEW")]}
                      </Pill>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      )}

      {content.length > 0 && (
      <section className="mt-6" aria-labelledby="content-heading">
        <h2 id="content-heading" className="mb-2 text-sm font-semibold text-navy/60">
          Website content
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {content.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="card flex items-center gap-3 px-4 py-3 transition-shadow hover:shadow-lift">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-aqua-soft text-teal">
                  <c.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-navy">
                    <bdi dir="ltr">{c.value}</bdi> {c.label}
                  </span>
                  <span className="block truncate text-xs text-navy/55">{c.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      )}
    </>
  );
}
