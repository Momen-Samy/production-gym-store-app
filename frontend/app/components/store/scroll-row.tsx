import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

const scrollTrack =
  "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 md:gap-6 lg:mx-0 lg:scroll-px-0 lg:px-0";

export function useScrollRow() {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdge({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scroll = (direction: 1 | -1) =>
    track.current?.scrollBy({
      left: direction * track.current.clientWidth * 0.8,
      behavior: "smooth",
    });

  return { track, edge, scroll };
}

export type ScrollRowController = ReturnType<typeof useScrollRow>;

export function ScrollRow({
  label,
  children,
  className,
  trackClassName,
  arrows = "overlay",
  controller,
  ...rest
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  trackClassName?: string;
  arrows?: "overlay" | "none";
  controller?: ScrollRowController;
  "aria-busy"?: boolean;
}) {
  const own = useScrollRow();
  const { track, edge, scroll } = controller ?? own;

  return (
    <div className={cn("relative", className)} {...rest}>
      <ul
        ref={track}
        aria-label={label}
        className={cn(scrollTrack, "relative pb-2", trackClassName)}
      >
        {children}
      </ul>
      {arrows === "overlay" && (
        <>
          <Arrow side="left" hidden={edge.start} onClick={() => scroll(-1)} />
          <Arrow side="right" hidden={edge.end} onClick={() => scroll(1)} />
        </>
      )}
    </div>
  );
}

export const productSlot = "w-[260px] shrink-0 snap-start";
export const bundleSlot = "w-[85%] shrink-0 snap-start sm:w-[365px]";

function Arrow({
  side,
  hidden,
  onClick,
}: {
  side: "left" | "right";
  hidden: boolean;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ArrowLeft01Icon : ArrowRight01Icon;
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={side === "left" ? "Scroll back" : "Scroll forward"}
      tabIndex={hidden ? -1 : 0}
      onClick={onClick}
      className={cn(
        "absolute top-[calc(50%-3rem)] hidden shadow-sm transition-opacity md:inline-flex",
        side === "left" ? "-left-5" : "-right-5",
        hidden && "pointer-events-none opacity-0",
      )}
    >
      <HugeiconsIcon icon={Icon} strokeWidth={1.5} aria-hidden />
    </Button>
  );
}
