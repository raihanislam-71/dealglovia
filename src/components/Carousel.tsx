import { Children, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

const INTERVAL = 3000;
/** The mouse must move this far before a press counts as a drag, so clicks still work. */
const DRAG_START = 6;

const LAYOUT = {
  /** 2, 3 or 5 equal product cards. */
  cards: "grid grid-flow-col auto-cols-[calc((100%-0.75rem)/2)] md:auto-cols-[calc((100%-2rem)/3)] lg:auto-cols-[calc((100%-4rem)/5)] gap-3 md:gap-4",
  /** Items as wide as their content. */
  auto: "grid grid-flow-col auto-cols-max gap-2 sm:gap-3",
};

/**
 * A row that moves one item at a time by itself, then starts again. Visitors can
 * drag it with the mouse, swipe it, or use the dots. It waits while they point at,
 * touch or tab into it, while it is off screen, and for people who asked their
 * device for less motion.
 */
export function Carousel({ label, layout = "cards", children }: { label: string; layout?: keyof typeof LAYOUT; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const held = useRef({ pointer: false, focus: false });
  const lastUsed = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  /** Scroll positions where an item starts at the left edge; one dot for each. */
  const [stops, setStops] = useState<number[]>([0]);
  const [active, setActive] = useState(0);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [playing, setPlaying] = useState(!reduced);
  const scrollable = stops.length > 1;

  const nearest = (left: number) => stops.reduce((best, stop, i) => (Math.abs(stop - left) < Math.abs(stops[best] - left) ? i : best), 0);
  const goTo = (index: number) => track.current?.scrollTo({ left: stops[index], behavior: reduced ? "auto" : "smooth" });

  useEffect(() => {
    const el = track.current!;
    const measure = () => {
      const items = [...el.children] as HTMLElement[];
      const end = el.scrollWidth - el.clientWidth;
      const next: number[] = [0];
      for (const item of items) {
        const left = Math.min(item.offsetLeft - items[0].offsetLeft, end);
        if (left > next[next.length - 1] + 4) next.push(left);
      }
      setStops((old) => (old.join() === next.join() ? old : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const item of el.children) observer.observe(item);
    return () => observer.disconnect();
  }, [children]);

  const tick = useRef(() => {});
  useEffect(() => {
    tick.current = () => {
      if (held.current.pointer || held.current.focus || document.hidden || Date.now() - lastUsed.current < INTERVAL) return;
      goTo((nearest(track.current!.scrollLeft) + 1) % stops.length);
    };
  });
  useEffect(() => {
    if (!playing || !scrollable) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.4 });
    observer.observe(track.current!);
    const timer = setInterval(() => visible && tick.current(), INTERVAL);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [playing, scrollable]);

  const hold = (by: "pointer" | "focus", value: boolean) => () => {
    held.current[by] = value;
  };
  const used = () => {
    lastUsed.current = Date.now();
  };

  // Touch screens scroll natively; this adds the same gesture for the mouse.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (e.pointerType === "mouse" && e.button === 0 && scrollable) drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < DRAG_START) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    e.currentTarget.scrollLeft = d.left - (e.clientX - d.x);
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true;
    used();
    // Finish on a whole item, in the direction of the drag.
    const left = track.current!.scrollLeft;
    const after = stops.findIndex((stop) => stop >= left - 2);
    goTo(left > d.left ? (after < 0 ? stops.length - 1 : after) : stops.filter((stop) => stop <= left + 2).length - 1);
  };

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      className="relative flex flex-col gap-3"
      onPointerEnter={hold("pointer", true)}
      onPointerLeave={hold("pointer", false)}
      onPointerCancel={hold("pointer", false)}
      onFocus={(e) => hold("focus", e.target.matches(":focus-visible"))()}
      onBlur={hold("focus", false)}
    >
      <div
        ref={track}
        onScroll={(e) => setActive(nearest(e.currentTarget.scrollLeft))}
        onTouchMove={used}
        onTouchEnd={used}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Letting go after a drag must not open the product under the mouse.
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
            dragged.current = false;
          }
        }}
        className={`${LAYOUT[layout]} overflow-x-auto no-scrollbar [@media(pointer:coarse)]:snap-x -my-2 py-2 ${scrollable ? "select-none cursor-grab active:cursor-grabbing" : ""}`}
      >
        {Children.map(children, (child) => <div className="snap-start min-w-0">{child}</div>)}
      </div>
      {scrollable && (
        <>
          <div className="flex justify-center flex-wrap">
            {stops.map((stop, i) => (
              <button key={stop} type="button" onClick={() => { used(); goTo(i); }} aria-label={`${label}: go to position ${i + 1} of ${stops.length}`} aria-current={i === active} className="group/dot h-6 px-[5px] flex items-center">
                <span className={`block h-2 rounded-full border transition-all duration-surface-enter ${i === active ? "w-4 bg-light-primary border-light-primary" : "w-2 border-light-primary group-hover/dot:bg-light-primary"}`} />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setPlaying((p) => !p)} className="sr-only focus:not-sr-only focus:absolute focus:right-2 focus:-top-8 focus:bg-light-surface-bright focus:px-2 focus:rounded-sm focus:text-label-md">
            {playing ? "Stop" : "Start"} automatic scrolling: {label}
          </button>
        </>
      )}
    </div>
  );
}
