"use client";

import { RequiredMark } from "@/components/site/RequiredMark";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { CircleCheck, Copy, Send, TriangleAlert } from "lucide-react";
import { submitServiceRequest, type RequestState } from "@/app/(public)/services/actions";
import type { Dict } from "@/lib/i18n";
import { CustomField, type FormField } from "@/components/site/CustomField";

/** The request form on a service page: the applicant's details, then the service's own questions. */
export function ServiceRequestForm({
  t,
  serviceId,
  askNationalId,
  fields,
}: {
  t: Dict["request"];
  serviceId: number;
  askNationalId: boolean;
  fields: FormField[];
}) {
  const [state, action, pending] = useActionState<RequestState, FormData>(submitServiceRequest, null);
  // Bumping the key gives a fresh, empty form after a successful request.
  const [formKey, setFormKey] = useState(0);
  const [dismissed, setDismissed] = useState<RequestState>(null);
  const [copied, setCopied] = useState(false);
  const [waiting, setWaiting] = useState(false);

  // Submitting by hand stops React from clearing the form when the server reports a mistake.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Documents upload as soon as they are chosen; sending before they finish would lose them.
    if (e.currentTarget.querySelector("[data-uploading]")) return setWaiting(true);
    setWaiting(false);
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  const errors: Record<string, string> = {
    required: t.errorRequired,
    fields: t.errorFields,
    files: t.errorFiles,
    email: t.errorEmail,
    long: t.errorTooLong,
    rate: t.errorRate,
    closed: t.errorClosed,
    generic: t.errorGeneric,
  };
  const star = <RequiredMark word={t.requiredWord} />;

  if (state?.ok && state !== dismissed && state.reference) {
    const reference = state.reference;
    return (
      <div className="card p-8 text-center" role="status">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-teal text-white">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        <h2 className="text-xl font-bold text-navy">{t.successTitle}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-navy/70">{t.successText}</p>
        <p className="mx-auto mt-5 inline-block rounded-2xl bg-aqua-soft px-6 py-3 text-2xl font-extrabold tracking-wider text-navy">
          <bdi dir="ltr">{reference}</bdi>
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              navigator.clipboard?.writeText(reference).then(() => setCopied(true));
            }}
          >
            <Copy className="size-4" aria-hidden="true" />
            {copied ? t.copied : t.copy}
          </button>
          <Link href={`/services/track?ref=${encodeURIComponent(reference)}`} className="btn-primary">
            {t.track}
          </Link>
        </div>
        <button
          type="button"
          className="mt-5 text-sm font-semibold text-teal hover:underline"
          onClick={() => {
            setDismissed(state);
            setCopied(false);
            setFormKey((k) => k + 1);
          }}
        >
          {t.another}
        </button>
      </div>
    );
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="card grid gap-5 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-navy">{t.formTitle}</h2>
      <input type="hidden" name="serviceId" value={serviceId} />

      {waiting && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t.filesWaiting}
        </p>
      )}
      {state && !state.ok && state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {errors[state.error]}
        </p>
      )}

      <p className="text-xs text-navy/60">
        <span aria-hidden="true" className="font-bold text-danger">
          *
        </span>{" "}
        {t.requiredNote}
      </p>

      <fieldset className="grid gap-5">
        <legend className="mb-3 text-sm font-semibold text-navy/60">{t.yourDetails}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className={askNationalId ? "" : "sm:col-span-2"}>
            <label htmlFor="sr-name" className="label">
              {t.name} {star}
            </label>
            <input id="sr-name" name="name" required minLength={2} maxLength={100} autoComplete="name" dir="auto" className="input" />
          </div>
          {askNationalId && (
            <div>
              <label htmlFor="sr-nid" className="label">
                {t.nationalId} {star}
              </label>
              <input
                id="sr-nid"
                name="nationalId"
                required
                minLength={4}
                maxLength={20}
                dir="ltr"
                placeholder="A123456"
                className="input uppercase"
              />
            </div>
          )}
          <div>
            <label htmlFor="sr-phone" className="label">
              {t.phone} {star}
            </label>
            <input
              id="sr-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              required
              maxLength={30}
              autoComplete="tel"
              dir="ltr"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="sr-email" className="label">
              {t.email}
            </label>
            <input id="sr-email" name="email" type="email" maxLength={120} autoComplete="email" dir="ltr" className="input" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sr-address" className="label">
              {t.address}
            </label>
            <input id="sr-address" name="address" maxLength={200} autoComplete="street-address" dir="auto" className="input" />
          </div>
        </div>
      </fieldset>

      {fields.length > 0 && (
        <fieldset className="grid gap-5 rounded-xl bg-aqua-soft p-4 sm:p-5">
          <legend className="sr-only">{t.serviceQuestions}</legend>
          <p aria-hidden="true" className="text-sm font-semibold text-navy/60">
            {t.serviceQuestions}
          </p>
          {fields.map((f) => (
            <CustomField key={f.id} field={f} labels={t} />
          ))}
        </fieldset>
      )}

      <div>
        <label htmlFor="sr-message" className="label">
          {t.message}
        </label>
        <textarea id="sr-message" name="message" maxLength={4000} rows={4} dir="auto" className="input resize-y" />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-canvas px-4 py-3 text-sm font-semibold text-navy">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-teal" />
        <span>
          {t.consent} {star}
        </span>
      </label>

      {/* Honeypot — hidden from people, tempting for bots. */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-sm text-xs text-navy/55">{t.privacy}</p>
        <button type="submit" disabled={pending} className="btn-primary shrink-0 px-6 py-3">
          <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
          {pending ? t.sending : t.send}
        </button>
      </div>
    </form>
  );
}
