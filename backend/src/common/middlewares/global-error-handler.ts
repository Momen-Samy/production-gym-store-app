import { DrizzleQueryError } from "drizzle-orm/errors";
import type { NextFunction, Request, Response } from "express";
import { DatabaseError } from "pg";
import { ZodError } from "zod";
import { env } from "../../config/env";
import {
  AppError,
  NotFoundError,
  type ValidationErrorDetail,
} from "../errors/app-error";
import { MulterError } from "multer";

interface ErrorResponsePayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: readonly ValidationErrorDetail[] | undefined;
    stack?: string | undefined;
  };
}

function extractPgError(err: unknown): DatabaseError | null {
  if (err instanceof DrizzleQueryError && err.cause instanceof DatabaseError) {
    return err.cause;
  }
  if (err instanceof DatabaseError) {
    return err;
  }
  return null;
}

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    new NotFoundError(
      `Route ${req.method} ${req.originalUrl} not found`,
      "ROUTE_NOT_FOUND",
    ),
  );
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const payload: ErrorResponsePayload = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && err.details.length > 0
          ? { details: err.details }
          : {}),
      },
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  if (err instanceof ZodError) {
    const details: ValidationErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.join(".") || "input",
      message: issue.message,
    }));
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details,
      },
    } satisfies ErrorResponsePayload);
    return;
  }

  if (err instanceof MulterError) {
    let code = "UPLOAD_ERROR";
    let message = err.message;

    if (err.code === "LIMIT_FILE_SIZE") {
      code = "FILE_TOO_LARGE";
      message = "Each image must be at most 5MB";
    } else if (err.code === "LIMIT_FILE_COUNT") {
      code = "TOO_MANY_FILES";
      message = "Too many images uploaded at once";
    } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
      code = "UNEXPECTED_FILE_FIELD";
      message = "Unexpected file field; upload images under 'images'";
    }

    res.status(400).json({
      success: false,
      error: {
        code,
        message,
      },
    } satisfies ErrorResponsePayload);
    return;
  }

  const pgError = extractPgError(err);
  if (pgError) {
    if (pgError.code === "23505") {
      res.status(409).json({
        success: false,
        error: {
          code: "CONFLICT",
          message: "Resource already exists",
        },
      } satisfies ErrorResponsePayload);
      return;
    }

    if (pgError.code === "23503") {
      res.status(400).json({
        success: false,
        error: {
          code: "FOREIGN_KEY_VIOLATION",
          message: "Referenced resource does not exist or is still in use",
        },
      } satisfies ErrorResponsePayload);
      return;
    }

    if (
      pgError.code === "23502" ||
      pgError.code === "23514" ||
      pgError.code === "22P02"
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Invalid database input",
        },
      } satisfies ErrorResponsePayload);
      return;
    }
  }

  console.error(
    `[UnhandledError] ${req.method} ${req.originalUrl}`,
    err instanceof Error ? (err.stack ?? err.message) : err,
  );

  const responseBody: ErrorResponsePayload = {
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal server error",
      ...(env.NODE_ENV !== "production" && err instanceof Error
        ? { stack: err.stack }
        : {}),
    },
  };

  res.status(500).json(responseBody);
}
