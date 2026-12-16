import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { EMPTY_ORDER_PHOTOS } from "~/lib/assets";

type WheelSlot = {
  id: string;
  src: string;
  angle: number;
};

const SLOT_COUNT = 24;
const ANGLE_STEP = 360 / SLOT_COUNT;

const WHEEL_SLOTS: WheelSlot[] = Array.from({ length: SLOT_COUNT }, (_, index) => ({
  id: `slot-${index}`,
  src: EMPTY_ORDER_PHOTOS[index % EMPTY_ORDER_PHOTOS.length] ?? "",
  angle: (index + 0.5) * ANGLE_STEP,
}));

export function EmptyOrdersBanner({ userName }: { userName?: string | null }) {
  const firstName = userName?.trim().split(/\s+/).at(0) ?? "";
  const greeting = firstName.length > 0 ? `Welcome, ${firstName}` : "Welcome";

  return (
    <section
      aria-label="No orders yet"
      className="orders-empty-stage relative overflow-hidden rounded-3xl bg-[#444446] text-white"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 pt-7 sm:px-10 sm:pt-10">
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight font-bold tracking-tight break-words text-white sm:text-3xl">
            {greeting}
          </h2>
          <p className="text-2xl leading-tight font-bold tracking-tight text-[#C0C0C0] sm:text-3xl">
            Ready to shop?
          </p>
        </div>
        <Button
          render={<Link to="/products" />}
          nativeButton={false}
          className="h-11 rounded-full bg-[#BB1E28] px-7 text-base font-semibold text-white hover:bg-[#a31922]"
        >
          Shop now
        </Button>
      </div>
      <div
        aria-hidden="true"
        className="orders-empty-viewport relative mt-6 w-full overflow-hidden sm:mt-8"
        style={{ height: "calc(var(--card-h) * 1.48)" }}
      >
        <div
          className="orders-empty-wheel absolute left-1/2 h-0 w-0"
          style={{ top: "calc(var(--wheel-r) + var(--card-h) / 2 + 8px)" }}
        >
          {WHEEL_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className="absolute overflow-hidden rounded-2xl bg-neutral-900 shadow-lg"
              style={{
                width: "var(--card-w)",
                height: "var(--card-h)",
                left: "calc(var(--card-w) / -2)",
                top: "calc(var(--card-h) / -2)",
                transform: `rotate(${slot.angle}deg) translateY(calc(var(--wheel-r) * -1))`,
              }}
            >
              <img
                src={slot.src}
                alt=""
                loading="eager"
                decoding="async"
                className="size-full object-cover"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
