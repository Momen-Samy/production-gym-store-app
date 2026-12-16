type Result = { ok: true } | { errors: Record<string, string> } | { error: string };

export function useFormResult(fetcher: { data?: unknown; state: string }) {
  const result = fetcher.data as Result | undefined;
  const busy = fetcher.state !== "idle";
  const errors: Record<string, string> =
    result && "errors" in result && result.errors ? result.errors : {};
  const error = result && "error" in result && result.error ? result.error : null;
  const saved = !busy && result !== undefined && "ok" in result;
  return { busy, errors, error, saved };
}
