import { isRouteErrorResponse, useRouteError } from "react-router";

function isNotFound(error: unknown): boolean {
  if (isRouteErrorResponse(error)) return error.status === 404;
  return typeof error === "object" && error !== null && "status" in error && error.status === 404;
}

export function useIsNotFound(): boolean {
  return isNotFound(useRouteError());
}
