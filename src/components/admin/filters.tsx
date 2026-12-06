import Link from "next/link";
import { X } from "lucide-react";

/** Classes for a status filter button. A button with nothing behind it is dimmed so staff see where the work is. */
export function chipClass(on: boolean, empty: boolean) {
  return `inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold ${
    on ? "bg-teal text-white" : `bg-white ring-1 ring-navy/10 hover:bg-aqua-soft ${empty ? "text-navy/35" : "text-navy/70"}`
  }`;
}

export function ChipCount({ on, n }: { on: boolean; n: number }) {
  return <span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-canvas"}`}>{n}</span>;
}

/** "Showing 3 messages · In progress · matching "street"" with a link back to the unfiltered list. Hidden when nothing is filtered. */
export function ActiveFilters({ total, noun, parts, clearHref }: { total: number; noun: string; parts: string[]; clearHref: string }) {
  if (parts.length === 0) return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-navy/70" aria-live="polite">
      <span>
        Showing <bdi dir="ltr">{total}</bdi> {noun}
        {total === 1 ? "" : "s"}
      </span>
      {parts.map((p) => (
        <span key={p} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-navy ring-1 ring-navy/10">
          {p}
        </span>
      ))}
      <Link href={clearHref} className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline">
        <X className="size-3" aria-hidden="true" />
        Clear filters
      </Link>
    </p>
  );
}
