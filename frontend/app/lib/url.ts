import { useLocation, useSearchParams } from "react-router";

function withParams(
  params: URLSearchParams,
  change: Record<string, string | null>,
  { resetPage = true }: { resetPage?: boolean } = {},
): string {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(change)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  if (resetPage && !("page" in change)) next.delete("page");
  return next.toString();
}

export function useListUrl(path?: string) {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const base = path ?? pathname;

  const hrefFor = (change: Record<string, string | null>) => {
    const search = withParams(params, change);
    return `${base}${search ? `?${search}` : ""}`;
  };

  const pageHref = (page: number) => hrefFor({ page: page === 1 ? null : String(page) });

  return { hrefFor, pageHref };
}
