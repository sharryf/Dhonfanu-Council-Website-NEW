"use client";

import { useRef, useState } from "react";
import { Check, FileUp, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { RequiredMark } from "@/components/site/RequiredMark";
import type { Dict } from "@/lib/i18n";
import type { FormField } from "@/components/site/CustomField";

export type FileLabels = Pick<
  Dict["request"],
  | "requiredWord"
  | "fileChoose"
  | "fileDrag"
  | "fileHint"
  | "fileUpTo"
  | "fileRemove"
  | "fileUploading"
  | "fileUploaded"
  | "errorFileType"
  | "errorFileSize"
  | "errorFileFailed"
>;

type Item = {
  key: number;
  name: string;
  size: number;
  status: "uploading" | "done" | "error";
  progress: number;
  token?: string;
  error?: string;
};

const MAX_BYTES = 5 * 1024 * 1024;
const EXT = ["pdf", "jpg", "jpeg", "png"];
const sizeLabel = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * A document upload question. Each file is sent to the server as soon as it is chosen; the request then
 * carries only the receipts (tokens), posted as `f_<id>`.
 */
export function FileField({ field: f, labels }: { field: FormField; labels: FileLabels }) {
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const nextKey = useRef(0);
  const requests = useRef(new Map<number, XMLHttpRequest>());
  const inputRef = useRef<HTMLInputElement>(null);
  const id = `cf-x-${f.id}`;

  const patch = (key: number, change: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
  const fill = (text: string, name: string) => text.replace("{name}", name).replace("{n}", String(f.maxFiles));

  function upload(key: number, file: File) {
    const xhr = new XMLHttpRequest();
    requests.current.set(key, xhr);
    xhr.open("POST", "/api/request-files");
    xhr.upload.onprogress = (e) => e.lengthComputable && patch(key, { progress: Math.round((e.loaded / e.total) * 100) });
    xhr.onload = () => {
      requests.current.delete(key);
      let body: { token?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && body.token) return patch(key, { status: "done", progress: 100, token: body.token });
      const error = body.error === "type" ? labels.errorFileType : body.error === "size" ? labels.errorFileSize : labels.errorFileFailed;
      patch(key, { status: "error", error: fill(error, file.name) });
    };
    xhr.onerror = () => {
      requests.current.delete(key);
      patch(key, { status: "error", error: fill(labels.errorFileFailed, file.name) });
    };
    const body = new FormData();
    body.set("file", file);
    xhr.send(body);
  }

  function add(files: FileList | File[]) {
    // Failed files stay visible until removed, but don't count against the limit.
    let room = f.maxFiles - items.filter((i) => i.status !== "error").length;
    const added: Item[] = [];
    for (const file of Array.from(files)) {
      const key = nextKey.current++;
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!EXT.includes(ext))
        added.push({ key, name: file.name, size: file.size, status: "error", progress: 0, error: fill(labels.errorFileType, file.name) });
      else if (file.size > MAX_BYTES)
        added.push({ key, name: file.name, size: file.size, status: "error", progress: 0, error: fill(labels.errorFileSize, file.name) });
      else if (room > 0) {
        room -= 1;
        added.push({ key, name: file.name, size: file.size, status: "uploading", progress: 0 });
        setTimeout(() => upload(key, file));
      }
    }
    setItems((list) => [...list, ...added]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(key: number) {
    requests.current.get(key)?.abort();
    requests.current.delete(key);
    setItems((list) => list.filter((i) => i.key !== key));
  }

  const done = items.filter((i) => i.status === "done");
  const full = items.filter((i) => i.status !== "error").length >= f.maxFiles;

  return (
    <div data-uploading={items.some((i) => i.status === "uploading") || undefined}>
      <input type="hidden" name={`f_${f.id}`} value={JSON.stringify(done.map((i) => ({ t: i.token, n: i.name })))} />
      <span id={`${id}-label`} className="label">
        {f.label} {f.required && <RequiredMark word={labels.requiredWord} />}
      </span>

      <ul className="grid gap-2" aria-labelledby={`${id}-label`}>
        {items.map((i) => (
          <li key={i.key} className={`rounded-xl border bg-white p-2.5 ${i.status === "error" ? "border-danger/40" : "border-navy/10"}`}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-8 shrink-0 items-end justify-center rounded-md bg-navy pb-1 text-[9px] font-bold text-aqua">
                {(i.name.split(".").pop() || "file").slice(0, 4).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-navy" dir="auto">
                  {i.name}
                </span>
                <span className="block text-xs text-navy/55">
                  <bdi dir="ltr">{sizeLabel(i.size)}</bdi>
                  {i.status === "uploading" && ` · ${labels.fileUploading} ${i.progress}%`}
                  {i.status === "done" && ` · ${labels.fileUploaded}`}
                </span>
              </span>
              {i.status === "uploading" && <LoaderCircle className="size-4 shrink-0 animate-spin text-teal" aria-hidden="true" />}
              {i.status === "done" && <Check className="size-4 shrink-0 text-teal" aria-hidden="true" />}
              {i.status === "error" && <TriangleAlert className="size-4 shrink-0 text-danger" aria-hidden="true" />}
              <button
                type="button"
                onClick={() => remove(i.key)}
                className="rounded-lg p-1.5 text-navy/55 hover:bg-canvas hover:text-navy"
                aria-label={`${labels.fileRemove}: ${i.name}`}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            {i.status === "uploading" && (
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-navy/10">
                <span className="block h-full bg-teal transition-[width]" style={{ width: `${i.progress}%` }} />
              </span>
            )}
            {i.status === "error" && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                {i.error}
              </p>
            )}
          </li>
        ))}
      </ul>

      {!full && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            add(e.dataTransfer.files);
          }}
          className={`${items.length ? "mt-2" : ""} rounded-xl border-2 border-dashed p-4 text-center ${over ? "border-teal bg-aqua" : "border-teal/60 bg-aqua-soft"}`}
        >
          <FileUp className="mx-auto size-6 text-teal" aria-hidden="true" />
          <label htmlFor={id} className="mt-1 block cursor-pointer text-sm text-navy">
            <span className="font-semibold text-teal underline">{labels.fileChoose}</span> {labels.fileDrag}
          </label>
          <p className="mt-0.5 text-xs text-navy/55">
            {labels.fileHint}
            {f.maxFiles > 1 && ` ${fill(labels.fileUpTo, "")}.`}
          </p>
          <input
            ref={inputRef}
            id={id}
            type="file"
            multiple={f.maxFiles > 1}
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="sr-only"
            onChange={(e) => e.target.files && add(e.target.files)}
          />
        </div>
      )}
      {f.help && <p className="mt-1 text-xs text-navy/55">{f.help}</p>}
    </div>
  );
}
