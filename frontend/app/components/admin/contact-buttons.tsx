import { Call02Icon, Copy01Icon, Tick02Icon, WhatsappIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { callHref, whatsappHref } from "./format";

type CopyState = "idle" | "copied" | "failed";

const COPY_LABEL: Record<CopyState, string> = {
  idle: "Copy number",
  copied: "Copied",
  failed: "Can't copy",
};

export function ContactButtons({
  phone,
  customerName,
  orderNumber,
  className,
  size = "lg",
}: {
  phone: string;
  customerName: string;
  orderNumber: string;
  className?: string;
  size?: "sm" | "lg";
}) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copyNumber() {
    let next: CopyState = "copied";
    try {
      await navigator.clipboard.writeText(phone);
    } catch {
      next = "failed";
    }
    setCopy(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopy("idle"), 1800);
  }

  const CopyGlyph = copy === "copied" ? Tick02Icon : Copy01Icon;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      <Button
        nativeButton={false}
        render={<a href={callHref(phone)} />}
        variant="outline"
        size={size}
        className="[@media(hover:hover)_and_(pointer:fine)]:hidden"
      >
        <HugeiconsIcon icon={Call02Icon} strokeWidth={1.5} data-icon="inline-start" />
        Call
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        onClick={copyNumber}
        className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
      >
        <HugeiconsIcon icon={CopyGlyph} strokeWidth={1.5} data-icon="inline-start" aria-hidden />
        <span role="status">{COPY_LABEL[copy]}</span>
      </Button>
      <Button
        nativeButton={false}
        render={
          <a
            href={whatsappHref(phone, customerName, orderNumber)}
            target="_blank"
            rel="noreferrer"
          />
        }
        variant="outline"
        size={size}
      >
        <HugeiconsIcon icon={WhatsappIcon} strokeWidth={1.5} data-icon="inline-start" />
        WhatsApp
      </Button>
    </div>
  );
}
