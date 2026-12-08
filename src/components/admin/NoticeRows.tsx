"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

type Row = { id: number; en: string; dv: string };

/** The saved text is one notice per line; blank lines are kept so the English and Dhivehi lists stay paired row by row. */
const toLines = (text: string) => (text ? text.split("\n") : []);

/**
 * Edits the notice ticker as a list: one row per notice, English and Dhivehi side by side.
 * It posts two hidden fields (tickerEn, tickerDv) holding one notice per line, in the same order.
 */
export function NoticeRows({ en, dv }: { en: string; dv: string }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const a = toLines(en);
    const b = toLines(dv);
    const count = Math.max(a.length, b.length, 1);
    return Array.from({ length: count }, (_, i) => ({ id: i, en: a[i] ?? "", dv: b[i] ?? "" }));
  });
  const [nextId, setNextId] = useState(rows.length);

  const update = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = () => {
    setRows((rs) => [...rs, { id: nextId, en: "", dv: "" }]);
    setNextId((n) => n + 1);
  };
  const remove = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));
  const move = (index: number, by: -1 | 1) =>
    setRows((rs) => {
      const to = index + by;
      if (to < 0 || to >= rs.length) return rs;
      const copy = [...rs];
      [copy[index], copy[to]] = [copy[to], copy[index]];
      return copy;
    });

  // A row left completely empty is simply not saved.
  const kept = rows.filter((r) => r.en.trim() || r.dv.trim());
  const clean = (v: string) => v.replace(/[\r\n|]+/g, " ").trim();

  return (
    <div className="grid gap-3">
      <input type="hidden" name="tickerEn" value={kept.map((r) => clean(r.en)).join("\n")} />
      <input type="hidden" name="tickerDv" value={kept.map((r) => clean(r.dv)).join("\n")} />

      <ol className="grid gap-3">
        {rows.map((row, i) => (
          <li key={row.id} className="grid items-start gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[auto_1fr_auto]">
            <span className="flex size-7 items-center justify-center rounded-full bg-teal text-xs font-bold text-white" aria-hidden="true">
              {i + 1}
            </span>
            <div className="grid gap-2">
              <textarea
                rows={2}
                value={row.en}
                onChange={(e) => update(row.id, { en: e.target.value })}
                aria-label={`Notice ${i + 1} in English`}
                placeholder="Notice text (English)"
                maxLength={300}
                className="input resize-none"
              />
              <textarea
                rows={2}
                value={row.dv}
                onChange={(e) => update(row.id, { dv: e.target.value })}
                aria-label={`Notice ${i + 1} in Dhivehi`}
                placeholder="ނޯޓިސް (ދިވެހި)"
                maxLength={300}
                dir="rtl"
                lang="dv"
                className="input resize-none"
              />
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="btn-outline px-2.5 py-2" aria-label={`Move notice ${i + 1} up`}>
                <ArrowUp className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === rows.length - 1}
                className="btn-outline px-2.5 py-2"
                aria-label={`Move notice ${i + 1} down`}
              >
                <ArrowDown className="size-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => remove(row.id)} className="btn-danger px-2.5 py-2" aria-label={`Remove notice ${i + 1}`}>
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <div>
        <button type="button" onClick={add} className="btn-outline px-3 py-2">
          <Plus className="size-4 text-teal" aria-hidden="true" />
          Add a notice
        </button>
      </div>
    </div>
  );
}
