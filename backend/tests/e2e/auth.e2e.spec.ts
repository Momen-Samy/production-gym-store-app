import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { user } from "../../src/modules/auth/auth.model";
import {
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Auth Module (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
  });

  afterAll(async () => {
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("supports anonymous sign-in, session lookup, rejects duplicate anonymous sign-in, and deletes anonymous user", async () => {
    const client = new E2ECookieClient(server.baseUrl);

    const anonRes = await client.post<{
      token: string;
      user: { id: string; name: string; isAnonymous: boolean; role: string };
    }>("/api/auth/sign-in/anonymous", {});

    expect(anonRes.status).toBe(200);
    expect(anonRes.body.user.id).toMatch(UUID_REGEX);
    expect(anonRes.body.user.isAnonymous).toBe(true);
    expect(anonRes.body.user.name).toBe("Guest");
    expect(anonRes.body.user.role).toBe("user");
    expect(client.hasCookie("better-auth.session_token")).toBe(true);
    createdUserIds.push(anonRes.body.user.id);

    const sessionRes = await client.get<{
      user: { id: string; isAnonymous: boolean };
    }>("/api/auth/get-session");
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.user.id).toBe(anonRes.body.user.id);
    expect(sessionRes.body.user.isAnonymous).toBe(true);

    // Calling sign-in/anonymous again while already anonymous is rejected
    const dupAnonRes = await client.post("/api/auth/sign-in/anonymous", {});
    expect(dupAnonRes.status).toBe(400);

    // Delete anonymous user and verify session is cleared
    const delRes = await client.post<{ success: boolean }>(
      "/api/auth/delete-anonymous-user",
      {},
    );
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    const afterDeleteSession = await client.get("/api/auth/get-session");
    expect(afterDeleteSession.status).toBe(200);
    expect(afterDeleteSession.body).toBeNull();

    const [dbRow] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, anonRes.body.user.id));
    expect(dbRow).toBeUndefined();
  });

  it("enforces phone on email sign-up, signs out, and signs back in", async () => {
    const client = new E2ECookieClient(server.baseUrl);
    const email = `e2e-user-${runId}@test.local`;
    const password = "Password123!";

    const missingPhoneRes = await client.post("/api/auth/sign-up/email", {
      name: "No Phone",
      email,
      password,
    });
    expect(missingPhoneRes.status).toBeGreaterThanOrEqual(400);

    const signUpRes = await client.post<{
      user: { id: string; email: string; phone: string; isAnonymous: boolean };
    }>("/api/auth/sign-up/email", {
      name: "Auth User",
      email,
      password,
      phone: "01012345678",
    });

    expect(signUpRes.status).toBe(200);
    expect(signUpRes.body.user.id).toMatch(UUID_REGEX);
    expect(signUpRes.body.user.email).toBe(email);
    expect(signUpRes.body.user.phone).toBe("01012345678");
    expect(signUpRes.body.user.isAnonymous).toBe(false);
    createdUserIds.push(signUpRes.body.user.id);

    const signOutRes = await client.post<{ success: boolean }>(
      "/api/auth/sign-out",
      {},
    );
    expect(signOutRes.status).toBe(200);

    const clearedSession = await client.get("/api/auth/get-session");
    expect(clearedSession.body).toBeNull();

    const signInRes = await client.post<{
      user: { id: string; email: string };
    }>("/api/auth/sign-in/email", {
      email,
      password,
    });
    expect(signInRes.status).toBe(200);
    expect(signInRes.body.user.id).toBe(signUpRes.body.user.id);
  });
});
