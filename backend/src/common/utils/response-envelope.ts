import type { Response } from "express";

export interface SuccessEnvelope<T> {
  success: true;
  data: T;
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  data: T,
): void {
  const body: SuccessEnvelope<T> = {
    success: true,
    data,
  };
  res.status(statusCode).json(body);
}
