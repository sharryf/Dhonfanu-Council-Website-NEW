import type { CSSProperties, ReactNode } from "react";
import { MapPin } from "lucide-react";
import { pick, type Dict, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { CountUp } from "@/components/site/CountUp";

type Stat = { id: number; labelEn: string; labelDv: string; value: string; unitEn: string; unitDv: string; icon: string; kind: string };

/** "≈ 1.5" → { approx: true, value: "1.5" } */
function splitValue(raw: string) {
  const approx = /^\s*[≈~]/.test(raw);
  return { approx, value: raw.replace(/^\s*[≈~]\s*/, "").trim() };
}

/** Numbers per row on wide screens, chosen so no row is left with a gap: 5 → 3 + 2, 7 → 4 + 3… */
function columnsFor(n: number) {
  if (n <= 4) return n;
  return n <= 6 ? 3 : 4;
}
const LG_BASIS: Record<number, string> = { 1: "lg:basis-full", 2: "lg:basis-1/2", 3: "lg:basis-1/3", 4: "lg:basis-1/4" };

/** Up to this many places, the route runs across the page on wide screens; more stops run downwards. */
const MAX_ACROSS = 5;

export function IslandStats({ stats, locale, t }: { stats: Stat[]; locale: Locale; t: Dict }) {
  const numbers = stats.filter((s) => s.kind !== "DISTANCE");
  const distances = stats.filter((s) => s.kind === "DISTANCE");
  if (!numbers.length && !distances.length) return null;

  const cols = columnsFor(numbers.length);
  const across = distances.length <= MAX_ACROSS;
  const stops = distances.length + 1;
  const h = (cls: string) => (across ? cls : "");

  return (
    <div className="grid gap-4">
      {numbers.length > 0 && (
        <section aria-labelledby="numbers-heading" className="navy-pattern rounded-3xl px-5 py-7 text-white sm:px-8">
          <h2 id="numbers-heading" className="mb-6 text-sm font-semibold text-aqua">
            {t.about.islandNumbers}
          </h2>
          <dl className="flex flex-wrap justify-center gap-y-8">
            {numbers.map((s, i) => {
              const { approx, value } = splitValue(s.value);
              const unit = pick(locale, s.unitEn, s.unitDv);
              // Thin dividers only between numbers that share a row (2 per row on phones).
              const divider = [numbers.length > 1 && i % 2 ? "border-s" : "", i % cols ? "lg:border-s" : "lg:border-s-0"].join(" ");
              return (
                <div
                  key={s.id}
                  className={`flex basis-1/2 flex-col-reverse border-aqua/20 px-4 sm:px-6 ${numbers.length === 1 ? "basis-full" : ""} ${LG_BASIS[cols]} ${divider}`}
                >
                  <dt className="mt-2 flex items-center gap-2 text-sm text-aqua">
                    <Icon name={s.icon} className="size-4 shrink-0" />
                    <span dir="auto">{pick(locale, s.labelEn, s.labelDv)}</span>
                  </dt>
                  <dd className="flex flex-wrap items-baseline gap-x-2">
                    <bdi dir="ltr" className="text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
                      {approx && <span className="me-0.5 text-aqua/70">~</span>}
                      <CountUp value={value} />
                    </bdi>
                    {unit && <span className="text-sm text-aqua">{unit}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}

      {distances.length > 0 && (
        <section aria-labelledby="distances-heading" className="card p-5 sm:p-7">
          <h2 id="distances-heading" className="mb-6 font-bold text-navy">
            {t.about.distances}
          </h2>
          <ol className={`relative flex flex-col ${h("lg:flex-row")}`} style={{ "--edge": `${50 / stops}%` } as CSSProperties}>
            {/* The dashed route, drawn behind the stops */}
            <span
              aria-hidden="true"
              className={`absolute bottom-10 start-6 top-10 border-s-2 border-dashed border-teal/50 ${h(
                "lg:bottom-auto lg:end-[var(--edge)] lg:start-[var(--edge)] lg:top-6 lg:border-s-0 lg:border-t-2",
              )}`}
            />
            <Stop across={across} dot={<MapPin className="size-5" aria-hidden="true" />} home name={t.about.island} note={t.about.here} />
            {distances.map((s) => {
              const { approx, value } = splitValue(s.value);
              const unit = pick(locale, s.unitEn, s.unitDv);
              return (
                <Stop
                  key={s.id}
                  across={across}
                  dot={<Icon name={s.icon} className="size-5" />}
                  name={pick(locale, s.labelEn, s.labelDv)}
                  note={approx ? t.about.approx : ""}
                  distance={
                    <span className="flex items-baseline gap-1 text-teal">
                      <bdi dir="ltr" className="text-xl font-extrabold">
                        {value}
                      </bdi>
                      {unit && <span className="text-xs">{unit}</span>}
                    </span>
                  }
                />
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

/**
 * One place on the route. Phones (and long routes): dot · name and note · distance on one row.
 * Wide screens: dot on the line with name, distance and note stacked under it.
 */
function Stop({
  across,
  dot,
  name,
  note,
  distance,
  home,
}: {
  across: boolean;
  dot: ReactNode;
  name: string;
  note: string;
  distance?: ReactNode;
  home?: boolean;
}) {
  const h = (cls: string) => (across ? cls : "");
  return (
    <li className={`relative flex h-20 items-center gap-4 ${h("lg:h-auto lg:flex-1 lg:flex-col lg:gap-1 lg:text-center")}`}>
      <span
        className={`relative flex size-12 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
          home ? "bg-teal text-white" : "bg-aqua-soft text-teal"
        } ${h("lg:mb-2")}`}
      >
        {dot}
      </span>
      <div className={`min-w-0 flex-1 ${h("lg:contents")}`}>
        <p className="font-semibold text-navy" dir="auto">
          {name}
        </p>
        {note && <p className={`text-xs text-navy/55 ${h("lg:order-last")}`}>{note}</p>}
      </div>
      {distance}
    </li>
  );
}
