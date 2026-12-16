export function paginate<T>(items: T[], page: number, pageSize: number) {
  const total = items.length;
  const pageCount = Math.ceil(total / pageSize);
  const current = Math.min(Math.max(page, 1), Math.max(pageCount, 1));
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total, page: current, pageCount };
}
