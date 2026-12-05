"use client";

import { startTransition, useActionState } from "react";
import { Check, Flag, Loader, Search, TriangleAlert, X } from "lucide-react";
import { trackRequest, type TrackState } from "@/app/(public)/services/actions";
import type { Dict } from "@/lib/i18n";

/** Reference + phone form, and the request's progress once found. */
export function TrackRequest({ t, defaultReference }: { t: Dict["request"]; defaultReference: string }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackRequest, null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={onSubmit} className="card grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6">
        <div>
          <label htmlFor="tr-ref" className="label">
            {t.reference}
          </label>
          <input id="tr-ref" name="reference" required defaultValue={defaultReference} placeholder="SR-2026-0001" dir="ltr" className="input uppercase" />
        </div>
        <div>
          <label htmlFor="tr-phone" className="label">
            {t.phone}
          </label>
          <input id="tr-phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" dir="ltr" className="input" />
        </div>
        <button type="submit" disabled={pending} className="btn-primary px-5 py-3">
          <Search className="size-4" aria-hidden="true" />
          {t.check}
        </button>
      </form>

      <div aria-live="polite">
        {state && !state.ok && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {state.error === "rate" ? t.errorRate : t.notFound}
          </p>
        )}
        {state?.ok && <Progress t={t} result={state} />}
      </div>
    </div>
  );
}

function Progress({ t, result }: { t: Dict["request"]; result: Extract<TrackState, { ok: true }> }) {
  const rejected = result.status === "REJECTED";
  const reached = { NEW: 1, IN_PROGRESS: 2, COMPLETED: 3, REJECTED: 3 }[result.status] ?? 1;
  const steps = [
    { label: t.status.NEW, date: result.sent, icon: Check },
    { label: t.status.IN_PROGRESS, date: result.started, icon: Loader },
    { label: rejected ? t.status.REJECTED : t.status.COMPLETED, date: result.closed, icon: rejected ? X : Flag },
  ];
  const statusLabel = t.status[result.status as keyof typeof t.status] ?? t.status.NEW;

  return (
    <section className="card p-5 sm:p-6" aria-label={result.reference}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-navy/55">
            <bdi dir="ltr">{result.reference}</bdi>
          </p>
          <h2 className="font-bold text-navy" dir="auto">
            {result.service}
          </h2>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${rejected ? "bg-navy text-white" : reached === 3 ? "bg-teal text-white" : "bg-aqua text-navy"}`}>
          {statusLabel}
        </span>
      </div>

      <ol className="relative grid grid-cols-3">
        {/* The line behind the steps, filled up to the current one */}
        <span aria-hidden="true" className="absolute inset-x-[16.6%] top-5 h-0.5 bg-navy/10" />
        <span
          aria-hidden="true"
          className="absolute start-[16.6%] top-5 h-0.5 bg-teal"
          style={{ width: `${(reached - 1) * 33.33}%` }}
        />
        {steps.map((s, i) => {
          const done = i < reached;
          return (
            <li key={i} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={i === reached - 1 ? "step" : undefined}>
              <span
                className={`flex size-10 items-center justify-center rounded-full ring-4 ring-white ${
                  done ? (rejected && i === 2 ? "bg-navy text-white" : "bg-teal text-white") : "bg-canvas text-navy/35"
                }`}
              >
                <s.icon className="size-5" aria-hidden="true" />
              </span>
              <span className={`text-sm font-semibold ${done ? "text-navy" : "text-navy/45"}`}>{s.label}</span>
              {done && s.date && <span className="text-xs text-navy/55">{s.date}</span>}
            </li>
          );
        })}
      </ol>

      {result.note && (
        <div className="mt-6 rounded-xl bg-aqua-soft p-4">
          <p className="mb-1 text-xs font-semibold text-navy/60">{t.note}</p>
          <p className="whitespace-pre-line text-sm text-navy" dir="auto">
            {result.note}
          </p>
        </div>
      )}
    </section>
  );
}
