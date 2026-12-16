import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import {
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  Pagination as PaginationRoot,
} from "~/components/ui/pagination";

const SLOTS = 7;

function pageWindow(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= SLOTS) return Array.from({ length: pageCount }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, null, pageCount];
  if (page >= pageCount - 3)
    return [1, null, ...Array.from({ length: 5 }, (_, i) => pageCount - 4 + i)];
  return [1, null, page - 1, page, page + 1, null, pageCount];
}

export function Pagination({
  page,
  pageCount,
  hrefFor,
  onPage,
  label = "Pages",
  preventScrollReset,
  alwaysShow = false,
}: {
  page: number;
  pageCount: number;
  hrefFor?: (page: number) => string;
  onPage?: (page: number) => void;
  label?: string;
  preventScrollReset?: boolean;
  alwaysShow?: boolean;
}) {
  if (pageCount < 1 || (!alwaysShow && pageCount <= 1)) return null;

  const control = (
    to: number,
    content: React.ReactNode,
    props: React.ComponentProps<typeof Button>,
  ) =>
    hrefFor ? (
      <Button
        {...props}
        nativeButton={false}
        render={<Link to={hrefFor(to)} preventScrollReset={preventScrollReset} />}
      >
        {content}
      </Button>
    ) : (
      <Button {...props} type="button" onClick={() => onPage?.(to)}>
        {content}
      </Button>
    );

  const step = (to: number, text: string, enabled: boolean) =>
    enabled ? (
      control(to, text, { variant: "outline" })
    ) : (
      <Button type="button" variant="outline" disabled>
        {text}
      </Button>
    );

  return (
    <PaginationRoot aria-label={label}>
      <PaginationContent className="flex-wrap justify-center gap-2">
        <PaginationItem>{step(page - 1, "Previous", page > 1)}</PaginationItem>
        {pageWindow(page, pageCount).map((n, i) =>
          n === null ? (
            <PaginationItem key={i < 3 ? "gap-start" : "gap-end"} className="hidden md:block">
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={n} className="hidden md:block">
              {control(n, n, {
                variant: n === page ? "outline" : "ghost",
                size: "icon",
                "aria-label": `Page ${n}`,
                "aria-current": n === page ? "page" : undefined,
              })}
            </PaginationItem>
          ),
        )}
        <PaginationItem className="text-muted-foreground text-sm tabular-nums md:hidden">
          Page {page} of {pageCount}
        </PaginationItem>
        <PaginationItem>{step(page + 1, "Next", page < pageCount)}</PaginationItem>
      </PaginationContent>
    </PaginationRoot>
  );
}
