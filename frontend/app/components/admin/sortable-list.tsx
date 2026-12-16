import { DragDropVerticalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

type Drag = {
  from: number;
  to: number;
  dy: number;
  settling: boolean;
};
type Layout = {
  y: number;
  tops: number[];
  heights: number[];
  gap: number;
};

const SETTLE_MS = 160;

function targetIndex(key: string, i: number) {
  if (key === "ArrowUp") return i - 1;
  if (key === "ArrowDown") return i + 1;
  return null;
}

export function SortableList<T extends { key: number | string }>({
  items,
  onMove,
  label,
  renderItem,
  className,
}: {
  items: T[];
  onMove: (from: number, to: number) => void;
  label: (index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  className?: string;
}) {
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const layout = useRef<Layout | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [drag, setDragState] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);

  function setDrag(next: Drag | null) {
    live.current = next;
    setDragState(next);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function begin(e: React.PointerEvent<HTMLButtonElement>, from: number) {
    if (e.button !== 0 || live.current) {
      return;
    }
    const boxes = rows.current.slice(0, items.length).map((r) => r?.getBoundingClientRect());
    if (boxes.some((r) => !r)) {
      return;
    }
    const rects = boxes as DOMRect[];
    layout.current = {
      y: e.clientY,
      tops: rects.map((r) => r.top),
      heights: rects.map((r) => r.height),
      gap: rects.length > 1 ? (rects[1]?.top ?? 0) - (rects[0]?.bottom ?? 0) : 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from, to: from, dy: 0, settling: false });
  }

  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const s = layout.current;
    const current = live.current;
    if (!s || !current || current.settling) {
      return;
    }
    const dy = e.clientY - s.y;
    const centre = (s.tops[current.from] ?? 0) + (s.heights[current.from] ?? 0) / 2 + dy;
    let to = current.from;
    for (let i = 0; i < items.length; i++) {
      if (i === current.from) {
        continue;
      }
      const mid = (s.tops[i] ?? 0) + (s.heights[i] ?? 0) / 2;
      if (i > current.from && centre >= mid) {
        to = Math.max(to, i);
      }
      if (i < current.from && centre <= mid) {
        to = Math.min(to, i);
      }
    }
    setDrag({ from: current.from, to, dy, settling: false });
  }

  function slotOffset(from: number, to: number) {
    const s = layout.current;
    if (!s || from === to) {
      return 0;
    }
    let total = 0;
    const [low, high] = from < to ? [from + 1, to] : [to, from - 1];
    for (let i = low; i <= high; i++) {
      total += (s.heights[i] ?? 0) + s.gap;
    }
    return from < to ? total : -total;
  }

  function release(commit: boolean) {
    const current = live.current;
    if (!current || current.settling) {
      return;
    }
    const to = commit ? current.to : current.from;
    const from = current.from;
    setDrag({ from, to, dy: slotOffset(from, to), settling: true });
    timer.current = setTimeout(
      () => {
        layout.current = null;
        setDrag(null);
        if (to !== from) {
          onMove(from, to);
        }
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SETTLE_MS,
    );
  }

  function onKey(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.key === "Escape") {
      release(false);
      return;
    }
    const to = targetIndex(e.key, i);
    if (to === null || to < 0 || to >= items.length) {
      return;
    }
    e.preventDefault();
    onMove(i, to);
  }

  function shift(i: number) {
    const s = layout.current;
    if (!drag || !s || i === drag.from) {
      return 0;
    }
    const room = (s.heights[drag.from] ?? 0) + s.gap;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) {
      return -room;
    }
    if (drag.from > drag.to && i >= drag.to && i < drag.from) {
      return room;
    }
    return 0;
  }

  return (
    <ul className={cn("flex flex-col gap-2", className)}>
      {items.map((item, i) => {
        const dragging = drag?.from === i;
        const offset = dragging ? drag.dy : shift(i);
        const animate = drag !== null && (!dragging || drag.settling);
        return (
          <li
            key={item.key}
            ref={(el) => {
              rows.current[i] = el;
            }}
            style={{
              transform: drag ? `translateY(${offset}px)` : undefined,
              transitionDuration: `${SETTLE_MS}ms`,
            }}
            className={cn(
              "bg-card relative flex items-center gap-2 rounded-2xl",
              dragging && "ring-border z-10 shadow-md ring-1",
              animate && "motion-safe:transition-transform motion-safe:ease-out",
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={label(i)}
              onPointerDown={(e) => begin(e, i)}
              onPointerMove={move}
              onPointerUp={() => release(true)}
              onPointerCancel={() => release(false)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn("touch-none", dragging ? "cursor-grabbing" : "cursor-grab")}
            >
              <HugeiconsIcon icon={DragDropVerticalIcon} strokeWidth={1.5} aria-hidden />
            </Button>
            {renderItem(item, i)}
          </li>
        );
      })}
    </ul>
  );
}
