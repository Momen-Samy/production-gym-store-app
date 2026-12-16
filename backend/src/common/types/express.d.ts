import type { Session } from "../../modules/auth/auth";

export type AuthSession = Session;
export type SessionUser = Session["user"];

declare global {
  namespace Express {
    interface Locals {
      session?: Session | null | undefined;
    }
  }
}

export {};
