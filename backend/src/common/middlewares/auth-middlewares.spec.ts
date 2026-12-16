const mockGetSession = jest.fn();
const mockFromNodeHeaders = jest.fn((headers) => headers);

jest.mock("better-auth/node", () => ({
  fromNodeHeaders: mockFromNodeHeaders,
}));

jest.mock("../../modules/auth/auth", () => ({
  getAuth: () => ({
    api: {
      getSession: mockGetSession,
    },
  }),
}));

import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";
import { optionalAuth } from "./optional-auth";
import { requireAuth, requireSession } from "./require-auth";
import { requireAdmin, requireRole } from "./require-role";

function makeReq(headers: Record<string, string> = {}): Request {
  return { headers } as unknown as Request;
}

function makeRes(initialLocals: Record<string, unknown> = {}): Response {
  return { locals: { ...initialLocals } } as unknown as Response;
}

function makeSession(
  role: string | null | undefined = "user",
  isAnonymous = false,
) {
  return {
    user: {
      id: "user-1",
      email: "user@test.com",
      name: "Test User",
      role,
      isAnonymous,
    },
    session: {
      id: "session-1",
      userId: "user-1",
      token: "tok-1",
      expiresAt: new Date(Date.now() + 60_000),
    },
  };
}

describe("auth middlewares", () => {
  beforeEach(() => {
    mockGetSession.mockReset();
    mockFromNodeHeaders.mockClear();
  });

  describe("optionalAuth", () => {
    it("attaches res.locals.session when authenticated and calls next", async () => {
      const session = makeSession("user");
      mockGetSession.mockResolvedValue(session);
      const req = makeReq({ cookie: "better-auth.session_token=abc" });
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      optionalAuth(req, res, next);
      await new Promise(process.nextTick);

      expect(mockFromNodeHeaders).toHaveBeenCalledWith(req.headers);
      expect(mockGetSession).toHaveBeenCalledTimes(1);
      expect(res.locals.session).toEqual(session);
      expect(next).toHaveBeenCalledWith();
    });

    it("sets res.locals.session to null when unauthenticated and calls next without error", async () => {
      mockGetSession.mockResolvedValue(null);
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      optionalAuth(req, res, next);
      await new Promise(process.nextTick);

      expect(res.locals.session).toBeNull();
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe("requireAuth", () => {
    it("attaches res.locals.session and calls next when authenticated", async () => {
      const session = makeSession("user");
      mockGetSession.mockResolvedValue(session);
      const req = makeReq({ cookie: "better-auth.session_token=abc" });
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAuth(req, res, next);
      await new Promise(process.nextTick);

      expect(res.locals.session).toEqual(session);
      expect(next).toHaveBeenCalledWith();
    });

    it("forwards UnauthorizedError to next when getSession returns null", async () => {
      mockGetSession.mockResolvedValue(null);
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAuth(req, res, next);
      await new Promise(process.nextTick);

      expect(next).toHaveBeenCalledTimes(1);
      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        UnauthorizedError,
      );
      expect(res.locals.session).toBeUndefined();
    });

    it("forwards UnauthorizedError when session belongs to an anonymous guest", async () => {
      mockGetSession.mockResolvedValue(makeSession("user", true));
      const req = makeReq({ cookie: "better-auth.session_token=anon" });
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAuth(req, res, next);
      await new Promise(process.nextTick);

      expect(next).toHaveBeenCalledTimes(1);
      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        UnauthorizedError,
      );
      expect(res.locals.session).toBeUndefined();
    });
  });

  describe("requireSession", () => {
    it("allows a registered user session", async () => {
      const session = makeSession("user", false);
      mockGetSession.mockResolvedValue(session);
      const req = makeReq({ cookie: "better-auth.session_token=abc" });
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireSession(req, res, next);
      await new Promise(process.nextTick);

      expect(res.locals.session).toEqual(session);
      expect(next).toHaveBeenCalledWith();
    });

    it("allows an anonymous guest session", async () => {
      const session = makeSession("user", true);
      mockGetSession.mockResolvedValue(session);
      const req = makeReq({ cookie: "better-auth.session_token=anon" });
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireSession(req, res, next);
      await new Promise(process.nextTick);

      expect(res.locals.session).toEqual(session);
      expect(next).toHaveBeenCalledWith();
    });

    it("forwards UnauthorizedError when getSession returns null", async () => {
      mockGetSession.mockResolvedValue(null);
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireSession(req, res, next);
      await new Promise(process.nextTick);

      expect(next).toHaveBeenCalledTimes(1);
      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        UnauthorizedError,
      );
      expect(res.locals.session).toBeUndefined();
    });
  });

  describe("requireRole", () => {
    it("allows a matching role", () => {
      const middleware = requireRole("admin");
      const req = makeReq();
      const res = makeRes({ session: makeSession("admin") });
      const next = jest.fn() as unknown as NextFunction;

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("defaults null or undefined role to 'user'", () => {
      const middleware = requireRole("user");
      const req = makeReq();
      const resNull = makeRes({ session: makeSession(null) });
      const resUndef = makeRes({ session: makeSession(undefined) });
      const next = jest.fn() as unknown as NextFunction;

      middleware(req, resNull, next);
      middleware(req, resUndef, next);

      expect(next).toHaveBeenNthCalledWith(1);
      expect(next).toHaveBeenNthCalledWith(2);
    });

    it("forwards UnauthorizedError when res.locals.session is missing or null", () => {
      const middleware = requireRole("user");
      const req = makeReq();
      const next = jest.fn() as unknown as NextFunction;

      middleware(req, makeRes(), next);
      middleware(req, makeRes({ session: null }), next);

      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        UnauthorizedError,
      );
      expect((next as jest.Mock).mock.calls[1][0]).toBeInstanceOf(
        UnauthorizedError,
      );
    });

    it("forwards ForbiddenError when role does not match", () => {
      const middleware = requireRole("admin");
      const req = makeReq();
      const res = makeRes({ session: makeSession("user") });
      const next = jest.fn() as unknown as NextFunction;

      middleware(req, res, next);

      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        ForbiddenError,
      );
    });
  });

  describe("requireAdmin", () => {
    it("allows role === 'admin' and sets res.locals.session", async () => {
      const session = makeSession("admin");
      mockGetSession.mockResolvedValue(session);
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAdmin(req, res, next);
      await new Promise(process.nextTick);

      expect(res.locals.session).toEqual(session);
      expect(next).toHaveBeenCalledWith();
    });

    it("forwards UnauthorizedError when unauthenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAdmin(req, res, next);
      await new Promise(process.nextTick);

      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        UnauthorizedError,
      );
    });

    it("forwards ForbiddenError when role !== 'admin'", async () => {
      mockGetSession.mockResolvedValue(makeSession("user"));
      const req = makeReq();
      const res = makeRes();
      const next = jest.fn() as unknown as NextFunction;

      requireAdmin(req, res, next);
      await new Promise(process.nextTick);

      expect((next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(
        ForbiddenError,
      );
    });
  });
});
