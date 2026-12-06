import Link from "next/link";
import { Archive, History, Mail, Phone, Printer, Search, TriangleAlert } from "lucide-react";
import { parseAnswers } from "@/lib/form-fields";
import { prisma } from "@/lib/db";
import { formatDateTime, telHref } from "@/lib/format";
import {
  REQUEST_RETENTION_MONTHS,
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABELS,
  SUBMISSION_TYPES,
  SUBMISSION_TYPE_LABELS,
  SUBMISSION_WAITING_DAYS,
  oneOf,
} from "@/lib/constants";
import { ActionForm, ConfirmForm } from "@/components/admin/ActionForm";
import { AutoSubmitSelect } from "@/components/admin/AutoSubmitSelect";
import { ActiveFilters, ChipCount, chipClass } from "@/components/admin/filters";
import { Select, TextArea } from "@/components/admin/fields";
import { AdminHeader, EmptyRow, Pill } from "@/components/admin/ui";
import { deleteSubmission, toggleArchiveSubmission, updateSubmission } from "../../actions";

export const metadata = { title: "Citizen inbox" };

const PAGE_SIZE = 20;
const DAY = 24 * 60 * 60 * 1000;
const TONE = { NEW: "teal", IN_PROGRESS: "aqua", RESOLVED: "muted" } as const;

const statusLabel = (s: string) => SUBMISSION_STATUS_LABELS[s as keyof typeof SUBMISSION_STATUS_LABELS] ?? s;
function eventText(e: { kind: string; fromStatus: string; toStatus: string }) {
  switch (e.kind) {
    case "RECEIVED":
      return "Message received";
    case "STATUS":
      return `Status changed: ${statusLabel(e.fromStatus)} → ${statusLabel(e.toStatus)}`;
    case "STAFF_NOTE":
      return "Staff note edited";
    case "ARCHIVED":
      return "Archived";
    case "RESTORED":
      return "Restored from archive";
    default:
      return e.kind;
  }
}

export default async function SubmissionsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status = oneOf(["OPEN", "ALL", "ARCHIVED", ...SUBMISSION_STATUSES] as const, sp.status, "OPEN");
  const type = oneOf(["ALL", ...SUBMISSION_TYPES] as const, sp.type, "ALL");
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  // Every word typed must appear in the name, phone, email, reference, subject or message.
  const search = q
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({
      OR: [
        { name: { contains: w } },
        { phone: { contains: w } },
        { email: { contains: w } },
        { reference: { contains: w } },
        { subject: { contains: w } },
        { message: { contains: w } },
      ],
    }));
  const byType = type === "ALL" ? {} : { type };
  const bySearch = search.length ? { AND: search } : {};
  const statusWhere =
    status === "ARCHIVED"
      ? { archivedAt: { not: null } }
      : { archivedAt: null, ...(status === "ALL" ? {} : status === "OPEN" ? { status: { in: ["NEW", "IN_PROGRESS"] } } : { status }) };

  const [items, total, byStatus, archivedCount, byKind] = await Promise.all([
    prisma.submission.findMany({
      where: { ...statusWhere, ...byType, ...bySearch },
      include: { service: { select: { titleEn: true, titleDv: true } }, events: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.submission.count({ where: { ...statusWhere, ...byType, ...bySearch } }),
    prisma.submission.groupBy({ by: ["status"], where: { archivedAt: null, ...byType }, _count: true }),
    prisma.submission.count({ where: { archivedAt: { not: null }, ...byType } }),
    prisma.submission.groupBy({ by: ["type"], where: statusWhere, _count: true }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const statusCount = new Map(byStatus.map((g) => [g.status, g._count]));
  const kindCount = new Map(byKind.map((g) => [g.type, g._count]));

  const tabs = [
    { key: "OPEN", label: "Open", count: (statusCount.get("NEW") ?? 0) + (statusCount.get("IN_PROGRESS") ?? 0) },
    ...SUBMISSION_STATUSES.map((s) => ({ key: s as string, label: SUBMISSION_STATUS_LABELS[s], count: statusCount.get(s) ?? 0 })),
    { key: "ARCHIVED", label: "Archived", count: archivedCount },
    { key: "ALL", label: "All", count: byStatus.reduce((n, g) => n + g._count, 0) },
  ];
  const link = (next: { status?: string; type?: string; page?: number }) => {
    const params = new URLSearchParams();
    const merged = { status, type, ...next };
    if (merged.status !== "OPEN") params.set("status", merged.status);
    if (merged.type !== "ALL") params.set("type", merged.type);
    if (q) params.set("q", q);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    return `/admin/submissions${params.size ? `?${params}` : ""}`;
  };
  const filterParts = [
    ...(status !== "OPEN" ? [tabs.find((t) => t.key === status)?.label ?? status] : []),
    ...(type !== "ALL" ? [SUBMISSION_TYPE_LABELS[type]] : []),
    ...(q ? [`matching "${q}"`] : []),
  ];
  const now = Date.now();

  return (
    <>
      <AdminHeader
        title="Citizen inbox"
        description="Inquiries, complaints and feedback sent from the Contact page. Service requests have their own section."
      />

      <form method="get" action="/admin/submissions" role="search" className="mb-4 flex flex-col gap-2 sm:flex-row">
        {status !== "OPEN" && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1 sm:max-w-xl">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-teal" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search name, phone, reference or message"
            aria-label="Search messages"
            className="input ps-10"
          />
        </div>
        <AutoSubmitSelect
          name="type"
          defaultValue={type}
          label="Type"
          className="sm:w-52"
          options={[
            { value: "ALL", label: `All types (${[...kindCount.values()].reduce((a, b) => a + b, 0)})` },
            ...SUBMISSION_TYPES.map((t) => ({ value: t as string, label: `${SUBMISSION_TYPE_LABELS[t]} (${kindCount.get(t) ?? 0})` })),
          ]}
        />
        <button type="submit" className="btn-outline px-4 py-2">
          Search
        </button>
      </form>

      <nav
        aria-label="Filter by status"
        className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={link({ status: t.key, page: 1 })}
            aria-current={t.key === status ? "page" : undefined}
            className={chipClass(t.key === status, t.count === 0)}
          >
            {t.label}
            <ChipCount on={t.key === status} n={t.count} />
          </Link>
        ))}
      </nav>

      <ActiveFilters total={total} noun="message" parts={filterParts} clearHref="/admin/submissions" />

      {status === "ARCHIVED" && (
        <p className="mb-4 rounded-xl bg-aqua-soft p-3 text-sm text-navy">
          Archived messages are deleted automatically {REQUEST_RETENTION_MONTHS} months after they were resolved.
        </p>
      )}

      {items.length === 0 ? (
        <EmptyRow text={q ? `No messages match "${q}".` : status === "OPEN" ? "All caught up — no open messages." : "No messages here."} />
      ) : (
        <ul className="grid gap-3">
          {items.map((s) => {
            const st = oneOf(SUBMISSION_STATUSES, s.status, "NEW");
            const open = st !== "RESOLVED";
            const days = Math.floor((now - s.createdAt.getTime()) / DAY);
            const late = open && days >= SUBMISSION_WAITING_DAYS;
            return (
              <li key={s.id} id={`m-${s.id}`} className="card scroll-mt-20 target:ring-2 target:ring-teal">
                <details open={st === "NEW" && items.length <= 3}>
                  <summary className="flex cursor-pointer list-none flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      <span className="mb-1 flex flex-wrap gap-1.5">
                        <Pill tone={TONE[st]}>{SUBMISSION_STATUS_LABELS[st]}</Pill>
                        <Pill tone={s.type === "COMPLAINT" ? "navy" : "aqua"}>
                          {SUBMISSION_TYPE_LABELS[oneOf(SUBMISSION_TYPES, s.type, "INQUIRY")]}
                        </Pill>
                        <Pill>{s.reference}</Pill>
                        {open && days >= 1 && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${late ? "bg-danger/10 text-danger" : "bg-canvas text-navy/60"}`}
                          >
                            {late && <TriangleAlert className="size-3" aria-hidden="true" />}
                            Waiting {days} day{days === 1 ? "" : "s"}
                          </span>
                        )}
                      </span>
                      <span className="block truncate font-semibold text-navy" dir="auto">
                        {s.subject || s.message.slice(0, 90) || s.service?.titleEn || s.service?.titleDv}
                      </span>
                      <span className="block text-xs text-navy/55">
                        <span dir="auto">{s.name}</span> · {formatDateTime(s.createdAt, "en")}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-teal">Open</span>
                  </summary>

                  <div className="grid gap-4 border-t border-navy/5 p-4 lg:grid-cols-[1fr_18rem]">
                    <div className="grid min-w-0 content-start gap-3">
                      {parseAnswers(s.answers).length > 0 && (
                        <dl className="divide-y divide-navy/5 rounded-xl border border-navy/10 text-sm">
                          {parseAnswers(s.answers).map((a, i) => (
                            <div key={i} className="grid gap-1 px-4 py-2 sm:grid-cols-[14rem_1fr]">
                              <dt className="text-navy/55">{a.labelEn || a.labelDv}</dt>
                              <dd className="whitespace-pre-line break-words font-semibold text-navy" dir="auto">
                                {s.locale === "dv" ? a.dv : a.en}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {s.message && (
                        <p className="whitespace-pre-line break-words rounded-xl bg-canvas p-4 text-sm text-navy" dir="auto">
                          {s.message}
                        </p>
                      )}
                      {(s.phone || s.email) && (
                        <p className="flex flex-wrap gap-2">
                          {s.phone && (
                            <a href={telHref(s.phone)} className="btn-primary px-3 py-2 text-sm">
                              <Phone className="size-4" aria-hidden="true" />
                              Call <bdi dir="ltr">{s.phone}</bdi>
                            </a>
                          )}
                          {s.email && (
                            <a
                              href={`mailto:${s.email}?subject=${encodeURIComponent(`Re: ${s.reference}`)}`}
                              className="btn-outline px-3 py-2 text-sm"
                            >
                              <Mail className="size-4" aria-hidden="true" />
                              Reply by email
                            </a>
                          )}
                        </p>
                      )}
                      <section aria-label="History" className="rounded-xl border border-navy/10">
                        <h3 className="flex items-center gap-2 border-b border-navy/5 px-4 py-2 text-sm font-bold text-navy">
                          <History className="size-4 text-teal" aria-hidden="true" />
                          History
                        </h3>
                        <ol className="divide-y divide-navy/5 text-sm">
                          {s.events.map((e) => (
                            <li key={e.id} className="px-4 py-2">
                              <p className="font-semibold text-navy">{eventText(e)}</p>
                              <p className="text-xs text-navy/55">
                                {formatDateTime(e.createdAt, "en")} · {e.actor === "sender" ? s.name : e.actor || "Staff"}
                              </p>
                            </li>
                          ))}
                          {s.events.length === 0 && (
                            <li className="px-4 py-2 text-navy/55">No history recorded (sent before history was added).</li>
                          )}
                        </ol>
                      </section>
                      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-navy/60">
                        {s.service && (
                          <div className="flex gap-1.5">
                            <dt>Service:</dt>
                            <dd className="font-semibold text-navy">{s.service.titleEn || s.service.titleDv}</dd>
                          </div>
                        )}
                        <div className="flex gap-1.5">
                          <dt>Written in:</dt>
                          <dd className="font-semibold text-navy">{s.locale === "dv" ? "Dhivehi" : "English"}</dd>
                        </div>
                        {s.resolvedAt && (
                          <div className="flex gap-1.5">
                            <dt>Resolved:</dt>
                            <dd className="font-semibold text-navy">{formatDateTime(s.resolvedAt, "en")}</dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    <div className="grid content-start gap-3">
                      <Link href={`/admin/print/${s.id}`} target="_blank" className="btn-outline">
                        <Printer className="size-4" aria-hidden="true" />
                        Print request
                      </Link>
                      <ActionForm action={updateSubmission} inline className="grid gap-3" submitLabel="Update">
                        <input type="hidden" name="id" value={s.id} />
                        <Select
                          label="Status"
                          name="status"
                          defaultValue={st}
                          options={SUBMISSION_STATUSES.map((v) => ({ value: v, label: SUBMISSION_STATUS_LABELS[v] }))}
                        />
                        <TextArea label="Staff note (not public)" name="adminNote" defaultValue={s.adminNote} rows={3} />
                      </ActionForm>
                      {(s.archivedAt || st === "RESOLVED") && (
                        <form action={toggleArchiveSubmission}>
                          <input type="hidden" name="id" value={s.id} />
                          <button type="submit" className="btn-outline w-full">
                            <Archive className="size-4" aria-hidden="true" />
                            {s.archivedAt ? "Restore from archive" : "Archive"}
                          </button>
                        </form>
                      )}
                      <ConfirmForm
                        action={deleteSubmission}
                        id={s.id}
                        confirmText="Delete this message permanently?"
                        label="Delete message"
                      />
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between">
          {page > 1 ? (
            <Link href={link({ page: page - 1 })} className="btn-outline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          <p className="text-sm text-navy/60">
            Page {page} of {pages}
          </p>
          {page < pages ? (
            <Link href={link({ page: page + 1 })} className="btn-outline">
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
