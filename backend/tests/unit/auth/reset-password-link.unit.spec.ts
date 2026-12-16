import { normalizeResetPasswordLink } from "../../../src/modules/auth/reset-password-link";

describe("normalizeResetPasswordLink", () => {
  it("rewrites backend origin and resolves relative callbackURL against clientOrigin", () => {
    const normalized = normalizeResetPasswordLink(
      "http://localhost:3000/api/auth/reset-password/abc123?callbackURL=%2Freset-password",
      "http://localhost:5173",
    );

    expect(normalized).toBe(
      "http://localhost:5173/api/auth/reset-password/abc123?callbackURL=http%3A%2F%2Flocalhost%3A5173%2Freset-password",
    );
  });

  it("preserves an already-absolute callbackURL while rewriting the endpoint origin", () => {
    const normalized = normalizeResetPasswordLink(
      "http://localhost:3000/api/auth/reset-password/abc123?callbackURL=http%3A%2F%2Flocalhost%3A5173%2Freset-password",
      "http://localhost:5173",
    );

    expect(normalized).toBe(
      "http://localhost:5173/api/auth/reset-password/abc123?callbackURL=http%3A%2F%2Flocalhost%3A5173%2Freset-password",
    );
  });
});
