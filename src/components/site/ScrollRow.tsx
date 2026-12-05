"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * A row of cards that scrolls sideways, snapping to whole cards. It follows the page direction, so in Dhivehi
 * it starts at the right. Arrow buttons on both sides help mouse users; each hides at its end of the row,
 * and both hide when everything fits. Phones just swipe. Children are the <li> cards.
 */
export function ScrollRow({
  header,
  children,
  prevLabel,
  nextLabel,
}: {
  header: ReactNode;
  children: ReactNode;
  prevLabel: string;
  nextLabel: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  // Arrows sit level with the middle of the cards' photos (their first child), never over the text.
  const [arrowTop, setArrowTop] = useState<number | null>(null);
  const [state, setState] = useState({
    overflow: false,
    atStart: true,
    atEnd: false,
    rtl: false,
  });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // scrollLeft runs negative in right-to-left pages, so measure the distance travelled.
    const travelled = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    const photo = el.firstElementChild?.firstElementChild as HTMLElement | null | undefined;
    if (photo) setArrowTop(photo.offsetTop + photo.offsetHeight / 2);
    setState({
      overflow: max > 4,
      atStart: travelled < 4,
      atEnd: travelled > max - 4,
      rtl: getComputedStyle(el).direction === "rtl",
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [update]);

  const move = (forward: boolean) => {
    const el = ref.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
    const rtl = getComputedStyle(el).direction === "rtl";
    const step = (card.offsetWidth + gap) * (forward ? 1 : -1) * (rtl ? -1 : 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: step, behavior: reduce ? "auto" : "smooth" });
  };

  // Navy with a white ring so it stands out on photos, navy panels and white card bodies alike.
  // Hidden on phones, where swiping is natural and the cards are narrow.
  const button =
    "absolute z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-navy text-white shadow-lift ring-4 ring-white/80 transition duration-200 hover:scale-105 hover:bg-teal active:scale-95 motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-aqua sm:flex";

  // Soft fade at each edge that still has cards beyond it, so the row ends gently instead of clipping.
  const fadeStart = state.overflow && !state.atStart;
  const fadeEnd = state.overflow && !state.atEnd;
  const [fadeLeft, fadeRight] = state.rtl ? [fadeEnd, fadeStart] : [fadeStart, fadeEnd];
  const mask =
    fadeLeft || fadeRight
      ? `linear-gradient(to right, ${fadeLeft ? "transparent" : "#000"} 0, #000 72px, #000 calc(100% - 72px), ${fadeRight ? "transparent" : "#000"} 100%)`
      : undefined;

  return (
    <>
      <div className="mb-4">{header}</div>
      <div className="relative">
        {/* Each arrow shows only while there is more to see on its side; in Dhivehi "next" is on the left. */}
        {state.overflow && !state.atStart && (
          <button
            type="button"
            className={`${button} -start-3`}
            style={{ top: arrowTop ?? "40%" }}
            onClick={() => move(false)}
            aria-label={prevLabel}
          >
            <ChevronLeft className="size-6 rtl:rotate-180" strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
        {state.overflow && !state.atEnd && (
          <button
            type="button"
            className={`${button} -end-3`}
            style={{ top: arrowTop ?? "40%" }}
            onClick={() => move(true)}
            aria-label={nextLabel}
          >
            <ChevronRight className="size-6 rtl:rotate-180" strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
        <ul
          ref={ref}
          style={{ maskImage: mask, WebkitMaskImage: mask }}
          className="-mx-2 flex snap-x snap-mandatory scroll-px-2 gap-5 overflow-x-auto px-2 pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </ul>
      </div>
    </>
  );
}
