import type { ApiResponse } from "@ox/backend/contracts";
import { ERROR_CODES } from "@ox/backend/contracts";
import { ApiError } from "./api-error.server";
import { handleApiRequest } from "./express.server";

function forwardHeaders(request: Request, init: RequestInit): Headers {
  const headers = new Headers(init.headers);
  const cookie = request.headers.get("Cookie");
  if (cookie && !headers.has("Cookie")) headers.set("Cookie", cookie);
  const forwardedFor = request.headers.get("X-Forwarded-For");
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

export function apiRaw(request: Request, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = forwardHeaders(request, init);
  return handleApiRequest(new Request(new URL(path, request.url), { ...init, headers }));
}

export async function api<T>(request: Request, path: string, init: RequestInit = {}): Promise<T> {
  const res = await apiRaw(request, path, init);
  const isJson = res.headers.get("Content-Type")?.includes("application/json") ?? false;
  const text = res.status === 204 || !isJson ? "" : await res.text();
  const body = text ? (JSON.parse(text) as ApiResponse<T>) : null;

  if (!res.ok || (body && !body.success)) {
    const error = body && !body.success ? body.error : null;
    throw new ApiError(
      res.status,
      error?.code ?? ERROR_CODES.INTERNAL_ERROR,
      error?.message ?? res.statusText,
      error?.details,
    );
  }
  return (body?.success ? body.data : undefined) as T;
}

export function readSetCookies(res: Response): string[] {
  const fn = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof fn === "function") return fn.call(res.headers);
  const single = res.headers.get("Set-Cookie");
  return single ? [single] : [];
}

export function mergeCookies(existingCookie: string | null, setCookieHeaders: string[]): string {
  const map = new Map<string, string>();
  if (existingCookie) {
    for (const part of existingCookie.split(";")) {
      const idx = part.indexOf("=");
      if (idx > 0) {
        map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      }
    }
  }
  for (const header of setCookieHeaders) {
    const first = header.split(";")[0] ?? "";
    const idx = first.indexOf("=");
    if (idx > 0) {
      map.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
    }
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
