import Link from "next/link";
import { Archive, Download, History, Mail, Paperclip, Phone, Printer } from "lucide-react";
import { prisma } from "@/lib/db";
import { parseAnswers } from "@/lib/form-fields";
import { formatDateTime, telHref } from "@/lib/format";
import { REQUEST_RETENTION_MONTHS as RETENTION_MONTHS, REQUEST_STATUSES, REQUEST_STATUS_LABELS, oneOf } from "@/lib/constants";
import { ActionForm, ConfirmForm } from "@/components/admin/ActionForm";
import { Select, TextArea } from "@/components/admin/fields";
import { AdminHeader, EmptyRow, Pill } from "@/components/admin/ui";
import { deleteServiceRequest, toggleArchiveServiceRequest, updateServiceRequest } from "../../actions";

export const metadata = { title: "Service requests" };

const PAGE_SIZE = 20;
const label = (s: string) => REQUEST_STATUS_LABELS[s as keyof typeof REQUEST_STATUS_LABELS] ?? s;
function eventText(e: { kind: string; fromStatus: string; toStatus: string }) {
  switch (e.kind) {
    case "SUBMITTED":
      return "Request sent";
    case "STATUS":
      return `Status changed: ${label(e.fromStatus)} → ${label(e.toStatus)}`;
    case "PUBLIC_NOTE":
      return "Note shown to the applicant changed";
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
const TONE = { NEW: "teal", IN_PROGRESS: "aqua", COMPLETED: "muted", REJECTED: "navy" } as const;

export default async function ServiceRequestsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; service?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status = oneOf(["ALL", "ARCHIVED", ...REQUEST_STATUSES] as const, sp.status, "NEW");
  const serviceId = Number.parseInt(sp.service ?? "", 10);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const byService = Number.isInteger(serviceId) ? { serviceId } : {};
  const where = {
    ...(status === "ARCHIVED" ? { archivedAt: { not: null } } : { archivedAt: null, ...(status === "ALL" ? {} : { status }) }),
    ...byService,
  };

  const [items, total, grouped, archivedCount, services] = await Promise.all([
    prisma.serviceRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { files: { orderBy: { id: "asc" } }, events: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } },
    }),
    prisma.serviceRequest.count({ where }),
    prisma.serviceRequest.groupBy({
      by: ["status"],
      where: { archivedAt: null, ...byService },
      _count: true,
    }),
    prisma.serviceRequest.count({ where: { archivedAt: { not: null }, ...byService } }),
    prisma.service.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }], select: { id: true, titleEn: true, titleDv: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const counts = new Map(grouped.map((g) => [g.status, g._count]));
  const tabs = [
    ...REQUEST_STATUSES.map((s) => ({ key: s, label: REQUEST_STATUS_LABELS[s], count: counts.get(s) ?? 0 })),
    { key: "ALL", label: "All", count: grouped.reduce((n, g) => n + g._count, 0) },
    { key: "ARCHIVED", label: "Archived", count: archivedCount },
  ];
  const query = (next: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { status, service: Number.isInteger(serviceId) ? serviceId : undefined, ...next };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined) params.set(k, String(v));
    return `/admin/requests?${params}`;
  };

  return (
    <>
      <AdminHeader
        title="Service requests"
        description="Requests sent from the service pages. Applicants follow their request on the tracking page with the reference number and their phone number."
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Filter by status" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={query({ status: t.key, page: undefined })}
              aria-current={t.key === status ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
                t.key === status ? "bg-teal text-white" : "bg-white text-navy/70 ring-1 ring-navy/10 hover:bg-aqua-soft"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-xs ${t.key === status ? "bg-white/20" : "bg-canvas"}`}>{t.count}</span>
            </Link>
          ))}
        </nav>
        <form method="get" action="/admin/requests" className="flex gap-2">
          <input type="hidden" name="status" value={status} />
          <select name="service" defaultValue={Number.isInteger(serviceId) ? String(serviceId) : ""} aria-label="Service" className="input py-2 lg:w-64">
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.titleEn || s.titleDv}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-outline px-3 py-2">
            Filter
          </button>
        </form>
      </div>

      {status === "ARCHIVED" && (
        <p className="mb-4 rounded-xl bg-aqua-soft p-3 text-sm text-navy">
          Archived requests stay available to applicants on the tracking page. Finished requests are deleted automatically{" "}
          {RETENTION_MONTHS} months after they were completed or rejected, together with their documents.
        </p>
      )}

      {items.length === 0 ? (
        <EmptyRow text={status === "NEW" ? "All caught up — no new requests." : "No requests here."} />
      ) : (
        <ul className="grid gap-3">
          {items.map((r) => {
            const st = oneOf(REQUEST_STATUSES, r.status, "NEW");
            const answers = parseAnswers(r.answers);
            return (
              <li key={r.id} id={`r-${r.id}`} className="card scroll-mt-20 target:ring-2 target:ring-teal">
                <details open={st === "NEW" && items.length <= 3}>
                  <summary className="flex cursor-pointer list-none flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      <span className="mb-1 flex flex-wrap gap-1.5">
                        <Pill tone={TONE[st]}>{REQUEST_STATUS_LABELS[st]}</Pill>
                        <Pill>{r.reference}</Pill>
                      </span>
                      <span className="block truncate font-semibold text-navy" dir="auto">
                        {r.serviceTitleEn || r.serviceTitleDv}
                      </span>
                      <span className="block text-xs text-navy/55">
                        <span dir="auto">{r.name}</span> · {r.phone} · {formatDateTime(r.createdAt, "en")}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-teal">Open</span>
                  </summary>

                  <div className="grid gap-4 border-t border-navy/5 p-4 lg:grid-cols-[1fr_20rem]">
                    <div className="grid min-w-0 content-start gap-3">
                      <dl className="divide-y divide-navy/5 rounded-xl border border-navy/10 text-sm">
                        {[
                          ["Name", r.name],
                          ["National ID", r.nationalId],
                          ["Address", r.address],
                          ["Written in", r.locale === "dv" ? "Dhivehi" : "English"],
                        ]
                          .filter(([, v]) => v)
                          .map(([label, value]) => (
                            <div key={label} className="grid gap-1 px-4 py-2 sm:grid-cols-[14rem_1fr]">
                              <dt className="text-navy/55">{label}</dt>
                              <dd className="break-words font-semibold text-navy" dir="auto">
                                {value}
                              </dd>
                            </div>
                          ))}
                        {answers.map((a, i) => (
                          <div key={i} className="grid gap-1 px-4 py-2 sm:grid-cols-[14rem_1fr]">
                            <dt className="text-navy/55">{a.labelEn || a.labelDv}</dt>
                            <dd className="whitespace-pre-line break-words font-semibold text-navy" dir="auto">
                              {r.locale === "dv" ? a.dv : a.en}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {r.files.length > 0 && (
                        <section aria-label="Attachments" className="rounded-xl border border-navy/10">
                          <h3 className="flex items-center gap-2 border-b border-navy/5 px-4 py-2 text-sm font-bold text-navy">
                            <Paperclip className="size-4 text-teal" aria-hidden="true" />
                            Attachments ({r.files.length})
                          </h3>
                          <ul className="divide-y divide-navy/5">
                            {r.files.map((file) => (
                              <li key={file.id} className="flex items-center gap-3 px-4 py-2">
                                <span className="flex h-10 w-8 shrink-0 items-end justify-center rounded-md bg-navy pb-1 text-[9px] font-bold text-aqua">
                                  {(file.storedName.split(".").pop() ?? "").toUpperCase()}
                                </span>
                                <a
                                  href={`/admin/files/${file.id}`}
                                  target="_blank"
                                  rel="noopener"
                                  className="min-w-0 flex-1 hover:text-teal"
                                >
                                  <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                                    {file.name}
                                  </span>
                                  <span className="block text-xs text-navy/55">
                                    {file.labelEn || file.labelDv} ·{" "}
                                    {file.size >= 1024 * 1024
                                      ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
                                      : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                                  </span>
                                </a>
                                <a
                                  href={`/admin/files/${file.id}?download`}
                                  className="btn-outline px-2.5 py-1.5 text-xs"
                                  aria-label={`Download ${file.name}`}
                                >
                                  <Download className="size-3.5" aria-hidden="true" />
                                  Download
                                </a>
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {r.message && (
                        <p className="whitespace-pre-line break-words rounded-xl bg-canvas p-4 text-sm text-navy" dir="auto">
                          {r.message}
                        </p>
                      )}
                      <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                        <a href={telHref(r.phone)} className="flex items-center gap-1.5 font-semibold text-navy hover:text-teal">
                          <Phone className="size-4 text-teal" aria-hidden="true" />
                          {r.phone}
                        </a>
                        {r.email && (
                          <a
                            href={`mailto:${r.email}?subject=${encodeURIComponent(`Re: ${r.reference}`)}`}
                            className="flex items-center gap-1.5 font-semibold text-navy hover:text-teal"
                          >
                            <Mail className="size-4 text-teal" aria-hidden="true" />
                            {r.email}
                          </a>
                        )}
                      </p>
                      <section aria-label="History" className="rounded-xl border border-navy/10">
                        <h3 className="flex items-center gap-2 border-b border-navy/5 px-4 py-2 text-sm font-bold text-navy">
                          <History className="size-4 text-teal" aria-hidden="true" />
                          History
                        </h3>
                        <ol className="divide-y divide-navy/5 text-sm">
                          {r.events.map((e) => (
                            <li key={e.id} className="px-4 py-2">
                              <p className="font-semibold text-navy">{eventText(e)}</p>
                              {e.note && (
                                <p className="mt-0.5 whitespace-pre-line break-words text-navy/70" dir="auto">
                                  {e.note}
                                </p>
                              )}
                              <p className="text-xs text-navy/55">
                                {formatDateTime(e.createdAt, "en")} · {e.actor === "applicant" ? "Applicant" : e.actor || "Staff"}
                              </p>
                            </li>
                          ))}
                          {r.events.length === 0 && (
                            <li className="px-4 py-2 text-navy/55">No history recorded (sent before history was added).</li>
                          )}
                        </ol>
                      </section>
                      <p className="text-xs text-navy/55">
                        Received {formatDateTime(r.createdAt, "en")}
                        {r.startedAt && ` · started ${formatDateTime(r.startedAt, "en")}`}
                        {r.closedAt && ` · ${st === "REJECTED" ? "rejected" : "completed"} ${formatDateTime(r.closedAt, "en")}`}
                      </p>
                    </div>

                    <div className="grid content-start gap-3">
                      <Link href={`/admin/print/request/${r.id}`} target="_blank" className="btn-outline">
                        <Printer className="size-4" aria-hidden="true" />
                        Print request
                      </Link>
                      <ActionForm action={updateServiceRequest} inline className="grid gap-3" submitLabel="Update">
                        <input type="hidden" name="id" value={r.id} />
                        <Select
                          label="Status"
                          name="status"
                          defaultValue={st}
                          options={REQUEST_STATUSES.map((s) => ({ value: s, label: REQUEST_STATUS_LABELS[s] }))}
                        />
                        <TextArea
                          label="Note shown to the applicant"
                          name="publicNote"
                          defaultValue={r.publicNote}
                          rows={3}
                          hint="Appears on the tracking page, e.g. a site visit time or what to bring."
                        />
                        <TextArea label="Staff note (not public)" name="adminNote" defaultValue={r.adminNote} rows={2} />
                      </ActionForm>
                      {(r.archivedAt || st === "COMPLETED" || st === "REJECTED") && (
                        <form action={toggleArchiveServiceRequest}>
                          <input type="hidden" name="id" value={r.id} />
                          <button type="submit" className="btn-outline w-full">
                            <Archive className="size-4" aria-hidden="true" />
                            {r.archivedAt ? "Restore from archive" : "Archive"}
                          </button>
                        </form>
                      )}
                      <ConfirmForm
                        action={deleteServiceRequest}
                        id={r.id}
                        confirmText="Delete this request and its attached documents permanently?"
                        label="Delete request"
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
            <Link href={query({ page: page - 1 })} className="btn-outline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          <p className="text-sm text-navy/60">
            Page {page} of {pages}
          </p>
          {page < pages ? (
            <Link href={query({ page: page + 1 })} className="btn-outline">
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
