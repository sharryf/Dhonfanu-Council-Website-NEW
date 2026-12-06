"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { FIELD_TYPES, FIELD_TYPE_LABELS, MAX_FIELDS, MAX_FILES_PER_FIELD, type FieldDef, type FieldType } from "@/lib/form-fields";

/** Editor for a service's request-form fields; the list is submitted as JSON in `fields`. */
export function FieldBuilder({ initial }: { initial: FieldDef[] }) {
  const [fields, setFields] = useState(initial);

  const update = (index: number, change: Partial<FieldDef>) => setFields((list) => list.map((f, i) => (i === index ? { ...f, ...change } : f)));
  const move = (index: number, by: -1 | 1) =>
    setFields((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  const add = () =>
    setFields((list) => [
      ...list,
      { id: `f${Date.now().toString(36)}`, labelEn: "", labelDv: "", type: "TEXT", required: false, helpEn: "", helpDv: "", options: "", maxFiles: 1 },
    ]);

  return (
    <div className="grid gap-3">
      <input type="hidden" name="fields" value={JSON.stringify(fields)} />
      {fields.length === 0 && <p className="text-sm text-navy/55">No extra questions. Applicants fill in only their details and an optional note.</p>}

      {fields.map((f, i) => (
        <fieldset key={f.id} className="grid gap-3 rounded-xl border border-navy/10 p-4">
          <legend className="px-1 text-sm font-bold text-navy">Field {i + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label">
              Label (English)
              <input className="input mt-1" value={f.labelEn} maxLength={160} onChange={(e) => update(i, { labelEn: e.target.value })} />
            </label>
            <label className="label">
              Label (Dhivehi)
              <input className="input mt-1" dir="rtl" lang="dv" value={f.labelDv} maxLength={160} onChange={(e) => update(i, { labelDv: e.target.value })} />
            </label>
            <label className="label">
              Type
              <select className="input mt-1" value={f.type} onChange={(e) => update(i, { type: e.target.value as FieldType })}>
                {FIELD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {FIELD_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold text-navy">
              <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} />
              Required
            </label>
            <label className="label">
              Help text (English, optional)
              <input className="input mt-1" value={f.helpEn} maxLength={300} onChange={(e) => update(i, { helpEn: e.target.value })} />
            </label>
            <label className="label">
              Help text (Dhivehi, optional)
              <input className="input mt-1" dir="rtl" lang="dv" value={f.helpDv} maxLength={300} onChange={(e) => update(i, { helpDv: e.target.value })} />
            </label>
          </div>
          {f.type === "FILE" && (
            <label className="label">
              Number of files allowed
              <select className="input mt-1" value={f.maxFiles} onChange={(e) => update(i, { maxFiles: Number(e.target.value) })}>
                {Array.from({ length: MAX_FILES_PER_FIELD }, (_, n) => (
                  <option key={n + 1} value={n + 1}>
                    {n + 1}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs font-normal text-navy/55">PDF, JPG or PNG, up to 5 MB each. Files are private: only signed-in staff can open them.</span>
            </label>
          )}
          {f.type === "SELECT" && (
            <label className="label">
              Dropdown choices, one per line: English | Dhivehi
              <textarea className="input mt-1" dir="auto" rows={4} value={f.options} onChange={(e) => update(i, { options: e.target.value })} />
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline px-2.5 py-2" aria-label={`Move field ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className="btn-outline px-2.5 py-2" aria-label={`Move field ${i + 1} down`} disabled={i === fields.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-danger px-2.5 py-2"
              aria-label={`Remove field ${i + 1}`}
              onClick={() => {
                if (!(f.labelEn || f.labelDv) || window.confirm("Remove this field?")) setFields((list) => list.filter((_, n) => n !== i));
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </fieldset>
      ))}

      {fields.length < MAX_FIELDS && (
        <button type="button" className="btn-outline justify-self-start" onClick={add}>
          <Plus className="size-4" aria-hidden="true" />
          Add field
        </button>
      )}
    </div>
  );
}
