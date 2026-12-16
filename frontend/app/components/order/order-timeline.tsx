import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { OrderStatus } from "@ox/backend/contracts";
import { formatDate, formatDateTime } from "~/lib/format";
import {
  CUSTOMER_FLOW,
  customerStatus,
  isTerminalStatus,
  ORDER_STATUS_LABEL,
} from "~/lib/order-status";
import { cn } from "~/lib/utils";

function stepProgress({
  steps,
  index,
  terminal,
  reached,
  currentIndex,
}: {
  steps: readonly OrderStatus[];
  index: number;
  terminal: boolean;
  reached: Set<OrderStatus>;
  currentIndex: number;
}): { done: boolean; nextDone: boolean } {
  const step = steps[index];
  const next = steps[index + 1];
  if (terminal) {
    return {
      done: step !== undefined && reached.has(step),
      nextDone: next !== undefined && reached.has(next),
    };
  }
  const upTo = (n: number) => currentIndex !== -1 && n <= currentIndex;
  return {
    done: (step !== undefined && reached.has(step)) || upTo(index),
    nextDone: upTo(index + 1),
  };
}

export function OrderTimeline({
  status: orderStatus,
  history: fullHistory,
  time = "dateTime",
}: {
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
  time?: "date" | "dateTime";
}) {
  const status = customerStatus(orderStatus);
  const terminal = isTerminalStatus(status);
  const steps = terminal ? fullHistory.map((h) => h.status) : CUSTOMER_FLOW;
  const reached = new Set(fullHistory.map((h) => h.status));
  const currentIndex = steps.indexOf(status);
  const format = time === "date" ? formatDate : formatDateTime;

  return (
    <ol>
      {steps.map((step, i) => {
        const { done, nextDone } = stepProgress({
          steps,
          index: i,
          terminal,
          reached,
          currentIndex,
        });
        const current = step === status;
        const at = fullHistory.find((h) => h.status === step)?.at;
        const last = i === steps.length - 1;
        const stopped = isTerminalStatus(step);

        return (
          <li
            key={step}
            aria-current={current ? "step" : undefined}
            className={cn("relative flex items-center gap-4", !last && "pb-8")}
          >
            {!last && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-6 left-3 h-[calc(100%-1.5rem)] w-px -translate-x-1/2",
                  nextDone ? "bg-brand" : "bg-line",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full",
                !done && "border-line bg-background border",
                done && !stopped && "bg-brand text-white",
                step === "canceled" && "bg-status-cancelled text-white",
                step === "returned" && "bg-status-refused text-white",
                current && "ring-foreground/10 ring-4",
              )}
            >
              {done ? (
                <HugeiconsIcon icon={stopped ? Cancel01Icon : Tick02Icon} className="size-4" />
              ) : null}
            </span>
            <p
              className={cn("flex-1", current ? "font-semibold" : !done && "text-muted-foreground")}
            >
              {ORDER_STATUS_LABEL[step]}
            </p>
            {at ? (
              <p className="text-muted-foreground shrink-0 tabular-nums">{format(at)}</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
