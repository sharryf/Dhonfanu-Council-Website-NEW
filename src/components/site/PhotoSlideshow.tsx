"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export type SlidePhoto = { url: string; caption: string };

/** How long each photo stays before the next fades in. */
const SLIDE_MS = 6000;

/**
 * Photos that take turns filling a panel, fading from one to the next every few seconds.
 * The slideshow pauses while the pointer or keyboard focus is on it and while it is off screen, and has a
 * pause button. The dots jump to a photo and phones can swipe; there are no side arrows, so the photo stays clear.
 * Visitors who prefer reduced motion get no automatic changes and no fade. The panel must give it a size (it fills its positioned parent).
 */
export function PhotoSlideshow({
  photos,
  eager = false,
  labels,
}: {
  photos: SlidePhoto[];
  /** Load the first photo straight away (the block is near the top of the page). */
  eager?: boolean;
  labels: { region: string; pause: string; play: string; photo: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false); // pointer or focus inside
  const [visible, setVisible] = useState(false);
  const count = photos.length;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const go = (to: number) => setIndex(((to % count) + count) % count);
  const running = playing && !held && visible;
  const current = photos[index];

  if (count < 2) {
    return current ? <Slide photo={current} active eager={eager} /> : null;
  }

  return (
    <div
      ref={ref}
      role="region"
      aria-roledescription="carousel"
      aria-label={labels.region}
      className="absolute inset-0 overflow-hidden bg-navy"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) < 40) return;
        // In Dhivehi the next photo comes from the left, so a swipe to the right moves forward.
        const rtl = ref.current ? getComputedStyle(ref.current).direction === "rtl" : false;
        go(index + (dx < 0 !== rtl ? 1 : -1));
      }}
    >
      {photos.map((p, i) => (
        <Slide key={p.url + i} photo={p} active={i === index} eager={eager && i === 0} label={`${labels.photo} ${i + 1} / ${count}`} />
      ))}

      {/* Time until the next photo; when it fills up the slideshow moves on, so pausing it pauses the slideshow. */}
      {playing && (
        <span
          key={index}
          aria-hidden="true"
          className="slide-progress absolute inset-x-0 top-0 z-10 h-1 origin-left bg-aqua rtl:origin-right"
          style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? "running" : "paused" }}
          onAnimationEnd={() => go(index + 1)}
        />
      )}

      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 bg-gradient-to-t from-navy/85 via-navy/45 to-transparent px-4 pb-3 pt-12 text-white">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? labels.pause : labels.play}
          title={playing ? labels.pause : labels.play}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/20 transition hover:bg-white/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua"
        >
          {playing ? (
            <Pause className="size-4" fill="currentColor" aria-hidden="true" />
          ) : (
            <Play className="size-4" fill="currentColor" aria-hidden="true" />
          )}
        </button>
        {/* Announced to screen readers only while the slideshow is paused, so it doesn't talk over the page. */}
        <p className="min-w-0 flex-1 truncate text-sm" dir="auto" aria-live={playing ? "off" : "polite"}>
          {current.caption}
        </p>
        <div className="flex shrink-0 items-center">
          {photos.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`${labels.photo} ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className="group/dot flex h-6 items-center px-1 focus-visible:outline-none"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 group-focus-visible/dot:ring-2 group-focus-visible/dot:ring-aqua motion-reduce:transition-none ${
                  i === index ? "w-5 bg-white" : "w-2 bg-white/50 group-hover/dot:bg-white/80"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Slide({ photo, active, eager, label }: { photo: SlidePhoto; active: boolean; eager: boolean; label?: string }) {
  return (
    <div
      role={label ? "group" : undefined}
      aria-roledescription={label ? "slide" : undefined}
      aria-label={label}
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-1000 ease-in-out motion-reduce:transition-none ${active ? "opacity-100" : "opacity-0"}`}
    >
      <img src={photo.url} alt="" loading={eager ? undefined : "lazy"} className="size-full object-cover" />
      {!label && photo.caption && (
        <p
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/85 to-transparent px-4 pb-3 pt-10 text-sm text-white"
          dir="auto"
        >
          {photo.caption}
        </p>
      )}
    </div>
  );
}
