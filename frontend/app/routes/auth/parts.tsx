function safeNext(value: string | null) {
  if (!value || !/^\/(?![/\\])/.test(value)) return "/";
  const url = new URL(value, "http://local");
  const pathname =
    url.pathname === "/_root.data" ? "/" : url.pathname.replace(/\.data$/, "") || "/";
  url.searchParams.delete("_routes");
  const query = url.searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function afterAuthPath(params: URLSearchParams, isAdmin = false) {
  const order = params.get("order");
  if (order && /^[\w-]+$/.test(order)) return `/order/${order}`;
  const rawNext = params.get("next");
  const next = safeNext(rawNext);
  if (
    isAdmin &&
    (!rawNext || next === "/" || next === "/account" || next.startsWith("/account/"))
  ) {
    return "/admin";
  }
  return next;
}

export function authHref(path: string, params: URLSearchParams) {
  const keep = new URLSearchParams();
  for (const key of ["next", "order"]) {
    const value = params.get(key);
    if (value) keep.set(key, value);
  }
  const query = keep.toString();
  return query ? `${path}?${query}` : path;
}
