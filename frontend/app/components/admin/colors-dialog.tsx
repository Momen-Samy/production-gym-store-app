import { Add01Icon, Delete02Icon, PaintBoardIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { AdminColor } from "@ox/backend/contracts";
import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { FieldError } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import type { action as colorsAction } from "~/routes/admin/colors";

function DeleteColorButton({
  color,
  onError,
}: {
  color: AdminColor;
  onError: (msg: string | null) => void;
}) {
  const fetcher = useFetcher<typeof colorsAction>();
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if ("error" in fetcher.data && fetcher.data.error) {
        onError(fetcher.data.error);
      } else {
        onError(null);
      }
    }
  }, [fetcher.state, fetcher.data, onError]);

  return (
    <fetcher.Form
      method="post"
      action="/admin/colors"
      onSubmit={(e) => {
        e.stopPropagation();
        onError(null);
      }}
    >
      <input type="hidden" name="intent" value="delete" />
      <input type="hidden" name="id" value={color.id} />
      <Button
        type="submit"
        variant="ghost"
        size="icon-xs"
        disabled={busy}
        aria-label={`Delete ${color.name}`}
      >
        <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.5} />
      </Button>
    </fetcher.Form>
  );
}

export function ColorsDialog({
  colors,
  triggerLabel = "Colors",
  triggerSize = "default",
}: {
  colors: AdminColor[];
  triggerLabel?: string;
  triggerSize?: "default" | "sm" | "lg";
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const createFetcher = useFetcher<typeof colorsAction>();
  const inputRef = useRef<HTMLInputElement>(null);

  const creating = createFetcher.state !== "idle";
  const createError =
    createFetcher.data && "error" in createFetcher.data ? createFetcher.data.error : null;

  useEffect(() => {
    if (
      createFetcher.state === "idle" &&
      createFetcher.data &&
      "ok" in createFetcher.data &&
      createFetcher.data.ok
    ) {
      setName("");
      inputRef.current?.focus();
    }
  }, [createFetcher.state, createFetcher.data]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setDeleteError(null);
      }}
    >
      <DialogTrigger
        render={
          <Button type="button" variant="outline" size={triggerSize}>
            <HugeiconsIcon icon={PaintBoardIcon} strokeWidth={1.5} data-icon="inline-start" />
            {triggerLabel}
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Variant colors</DialogTitle>
          <DialogDescription>
            Add colors here to make them selectable on product variants.
          </DialogDescription>
        </DialogHeader>

        <createFetcher.Form
          method="post"
          action="/admin/colors"
          onSubmit={(e) => {
            e.stopPropagation();
            setDeleteError(null);
          }}
          className="flex flex-col gap-2"
        >
          <input type="hidden" name="intent" value="create" />
          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. navy blue"
              aria-label="Color name"
              aria-invalid={Boolean(createError)}
              disabled={creating}
            />
            <Button type="submit" disabled={creating || name.trim().length === 0}>
              <HugeiconsIcon icon={Add01Icon} strokeWidth={1.5} data-icon="inline-start" />
              Add
            </Button>
          </div>
          <FieldError>{createError ?? deleteError}</FieldError>
        </createFetcher.Form>

        <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto pt-1">
          {colors.length === 0 ? (
            <p className="text-muted-foreground text-sm">No colors added yet.</p>
          ) : (
            colors.map((c) => (
              <Badge key={c.id} variant="outline" className="h-7 gap-1.5 pr-1 pl-2.5 capitalize">
                <span>{c.name}</span>
                {c.name !== "standard" ? (
                  <DeleteColorButton color={c} onError={setDeleteError} />
                ) : null}
              </Badge>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
