import type { ErrorCode } from "@ox/backend/contracts";
import { data } from "react-router";
import type { FieldErrors } from "./form";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string = code,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Failure = { error: string | null; errors: FieldErrors };

type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; response: ReturnType<typeof data<E & Failure>> };

export async function apiOrFieldErrors<T, E extends object = Record<never, never>>(
  fn: () => Promise<T>,
  map: Partial<Record<ErrorCode, string | FieldErrors>>,
  extra?: E,
): Promise<Result<T, E>> {
  try {
    return { ok: true, value: await fn() };
  } catch (error) {
    const mapped = error instanceof ApiError ? map[error.code as ErrorCode] : undefined;
    if (!(error instanceof ApiError) || mapped === undefined) throw error;
    const failure: Failure =
      typeof mapped === "string" ? { error: mapped, errors: {} } : { error: null, errors: mapped };
    return {
      ok: false,
      response: data({ ...extra, ...failure } as E & Failure, { status: error.status }),
    };
  }
}
