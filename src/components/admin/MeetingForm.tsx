"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { FormState } from "@/lib/form-state";
import { countVotes, meetingName, type Attendee, type AttendanceStatus, type Vote } from "@/lib/meetings";
import { ActionForm } from "./ActionForm";
import { FileInput } from "./fields";

export type DecisionDraft = { summary: string; result: string; votes: Vote[] };
export type MeetingDraft = {
  id?: number;
  term: number;
  number: number;
  date: string;
  type: string;
  title: string;
  published: boolean;
  minutesUrl: string;
  decisionsUrl: string;
  attendance: Attendee[];
  decisions: DecisionDraft[];
};

type Keyed = DecisionDraft & { key: number };

export function MeetingForm({
  meeting,
  action,
  lastNumbers = {},
}: {
  meeting: MeetingDraft;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  /** Highest number used so far, keyed "term:type"; a new meeting suggests the next one. */
  lastNumbers?: Record<string, number>;
}) {
  const [attendance, setAttendance] = useState(meeting.attendance);
  const [decisions, setDecisions] = useState<Keyed[]>(() => meeting.decisions.map((d, i) => ({ ...d, key: i })));
  const [nextKey, setNextKey] = useState(meeting.decisions.length);
  // Controlled so the name preview updates while typing.
  const [term, setTerm] = useState(String(meeting.term));
  const [type, setType] = useState(meeting.type);
  const [number, setNumber] = useState(String(meeting.number));
  const [numberEdited, setNumberEdited] = useState(Boolean(meeting.id));
  const [custom, setCustom] = useState(Boolean(meeting.title));

  // On a new meeting, follow the next free number for the chosen term and type until staff type their own.
  const suggest = (t: string, ty: string) => {
    if (!numberEdited) setNumber(String((lastNumbers[`${t}:${ty}`] ?? 0) + 1));
  };
  const preview = meetingName({ term: Number(term) || 0, number: Number(number) || 0, type }, "dv");

  const update = (key: number, change: Partial<DecisionDraft>) =>
    setDecisions((list) => list.map((d) => (d.key === key ? { ...d, ...change } : d)));
  const setVote = (d: Keyed, index: number, vote: Vote) =>
    update(d.key, { votes: attendance.map((_, i) => (i === index ? vote : (d.votes[i] ?? ""))) });
  const addDecision = () => {
    setDecisions((list) => [...list, { key: nextKey, summary: "", result: "", votes: [] }]);
    setNextKey(nextKey + 1);
  };

  const payload = JSON.stringify({
    attendance,
    decisions: decisions.map(({ summary, result, votes }) => ({ summary, result, votes })),
  });

  return (
    <ActionForm action={action} submitLabel="Save meeting">
      {meeting.id && <input type="hidden" name="id" value={meeting.id} />}
      <input type="hidden" name="payload" value={payload} />

      <section className="card grid gap-4 p-5">
        <h2 className="font-bold text-navy">Meeting</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="label">
            Council term (ދައުރު)
            <input
              className="input mt-1"
              type="number"
              name="term"
              min={1}
              max={99}
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                suggest(e.target.value, type);
              }}
            />
          </label>
          <label className="label">
            Type
            <select
              className="input mt-1"
              name="type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                suggest(term, e.target.value);
              }}
            >
              <option value="REGULAR">Regular</option>
              <option value="EMERGENCY">Emergency</option>
            </select>
          </label>
          <label className="label">
            Meeting number
            <input
              className="input mt-1"
              type="number"
              name="number"
              min={1}
              value={number}
              onChange={(e) => {
                setNumber(e.target.value);
                setNumberEdited(true);
              }}
            />
          </label>
          <label className="label">
            Date
            <input className="input mt-1" type="date" name="date" defaultValue={meeting.date} />
          </label>
        </div>
        <p className="-mt-1 text-xs text-navy/55">Regular and emergency meetings are numbered separately within each term.</p>

        <div className={`rounded-xl bg-aqua-soft p-4 ${custom ? "opacity-50" : ""}`}>
          <p className="text-xs font-semibold text-navy/60">Name shown on the website</p>
          <p dir="rtl" lang="dv" className="mt-1 text-lg font-bold text-navy">
            {preview}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-navy">
          <input type="checkbox" name="customName" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
          Use a custom name instead (for special meetings)
        </label>
        {custom && (
          <label className="label">
            Custom name
            <input className="input mt-1" name="title" dir="auto" maxLength={160} defaultValue={meeting.title} required />
          </label>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <FileInput label="Decisions (PDF)" name="decisionsPdf" kind="document" currentUrl={meeting.decisionsUrl} hint="The signed decisions document. PDF only, up to 20 MB." />
          <FileInput label="Minutes (PDF)" name="minutes" kind="document" currentUrl={meeting.minutesUrl} hint="The meeting minutes (ޔައުމިއްޔާ). PDF only, up to 20 MB." />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-navy">Attendance</h2>
        {attendance.length === 0 && <p className="mt-2 text-sm text-danger">Add current council members first, under Council, WDC &amp; staff.</p>}
        <ul className="mt-2 divide-y divide-navy/5">
          {attendance.map((a, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{a.nameEn || a.nameDv}</span>
              <select
                aria-label={`Attendance of ${a.nameEn || a.nameDv}`}
                className="input w-36"
                value={a.status}
                onChange={(e) => setAttendance((list) => list.map((x, n) => (n === i ? { ...x, status: e.target.value as AttendanceStatus } : x)))}
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LEAVE">On leave</option>
              </select>
            </li>
          ))}
        </ul>
      </section>

      {decisions.map((d, index) => {
        const totals = countVotes(attendance.map((a, i) => (a.status === "PRESENT" ? (d.votes[i] ?? "") : "")));
        return (
          <section key={d.key} className="card grid gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-navy">Decision {index + 1}</h2>
              <button
                type="button"
                className="btn-danger px-2.5 py-2"
                aria-label={`Remove decision ${index + 1}`}
                onClick={() => {
                  if (!d.summary || window.confirm("Remove this decision and its votes?")) setDecisions((list) => list.filter((x) => x.key !== d.key));
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
            <label className="label">
              Summary (Dhivehi)
              <textarea className="input mt-1" dir="rtl" lang="dv" rows={3} maxLength={2000} value={d.summary} onChange={(e) => update(d.key, { summary: e.target.value })} />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-navy">Votes</h3>
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => update(d.key, { votes: attendance.map((a) => (a.status === "PRESENT" ? "FOR" : "")) })}>
                Mark all present as For
              </button>
            </div>
            <ul className="divide-y divide-navy/5">
              {attendance.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>{a.nameEn || a.nameDv}</span>
                  {a.status === "PRESENT" ? (
                    <select aria-label={`Vote of ${a.nameEn || a.nameDv}`} className="input w-36" value={d.votes[i] ?? ""} onChange={(e) => setVote(d, i, e.target.value as Vote)}>
                      <option value="">Not recorded</option>
                      <option value="FOR">For</option>
                      <option value="AGAINST">Against</option>
                    </select>
                  ) : (
                    <span className="w-36 text-navy/45">{a.status === "LEAVE" ? "On leave" : "Absent"}</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-sm text-navy/60" aria-live="polite">
              Totals: For {totals.FOR}, Against {totals.AGAINST}
            </p>
            <label className="label">
              Result
              <select className="input mt-1" value={d.result} onChange={(e) => update(d.key, { result: e.target.value })}>
                <option value="">Choose…</option>
                <option value="PASSED">Passed</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </label>
          </section>
        );
      })}

      <button type="button" className="btn-outline justify-self-start" onClick={addDecision}>
        <Plus className="size-4" aria-hidden="true" />
        Add decision
      </button>

      <label className="flex items-center gap-2 text-sm font-semibold text-navy">
        <input type="checkbox" name="published" defaultChecked={meeting.published} />
        Publish on website
      </label>
    </ActionForm>
  );
}
