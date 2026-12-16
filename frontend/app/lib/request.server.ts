export function parseQuery<T>(request: Request, schema: { parse(input: unknown): T }): T {
  const params: Record<string, string> = {};
  for (const [key, value] of new URL(request.url).searchParams) {
    if (value !== "") params[key] = value;
  }
  return schema.parse(params);
}
