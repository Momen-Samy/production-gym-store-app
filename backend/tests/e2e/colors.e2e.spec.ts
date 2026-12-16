import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { colors } from "../../src/modules/colors/colors.model";
import {
  createAdminTestUser,
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Colors Module (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdColorIds: string[] = [];
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`colors-${runId}`);
    createdUserIds.push(adminCreds.userId);
  });

  afterAll(async () => {
    if (createdColorIds.length > 0) {
      await db.delete(colors).where(inArray(colors.colorId, createdColorIds));
    }
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("allows admin to create and delete colors while restricting mutations to admins and protecting standard", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    const colorName = `e2e-olive-${runId}`;
    const createRes = await adminClient.post<{
      success: true;
      data: {
        color: {
          colorId: string;
          name: string;
        };
      };
    }>("/api/colors", { name: `  E2E-Olive-${runId}  ` });
    expect(createRes.status).toBe(201);
    const colorId = createRes.body.data.color.colorId;
    expect(colorId).toMatch(UUID_REGEX);
    expect(createRes.body.data.color.name).toBe(colorName);
    createdColorIds.push(colorId);

    const dupRes = await adminClient.post("/api/colors", {
      name: colorName.toUpperCase(),
    });
    expect(dupRes.status).toBe(409);

    const publicClient = new E2ECookieClient(server.baseUrl);
    const publicList = await publicClient.get<{
      data: { colors: Array<{ colorId: string; name: string }> };
    }>("/api/colors");
    expect(publicList.status).toBe(200);
    expect(
      publicList.body.data.colors.some(
        (c) => c.colorId === colorId && c.name === colorName,
      ),
    ).toBe(true);

    const unauthCreate = await publicClient.post("/api/colors", {
      name: `blocked-${runId}`,
    });
    expect(unauthCreate.status).toBe(401);

    const unauthDelete = await publicClient.delete(`/api/colors/${colorId}`);
    expect(unauthDelete.status).toBe(401);

    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    createdUserIds.push(anonRes.body.user.id);

    const guestCreate = await guestClient.post("/api/colors", {
      name: `guest-blocked-${runId}`,
    });
    expect(guestCreate.status).toBe(401);

    const standardColor = publicList.body.data.colors.find(
      (c) => c.name === "standard",
    );
    if (standardColor) {
      const delStandard = await adminClient.delete(
        `/api/colors/${standardColor.colorId}`,
      );
      expect(delStandard.status).toBe(400);
    }

    const delRes = await adminClient.delete<{
      data: { color: { colorId: string; name: string } };
    }>(`/api/colors/${colorId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.color.colorId).toBe(colorId);

    const listAfterDelete = await publicClient.get<{
      data: { colors: Array<{ colorId: string; name: string }> };
    }>("/api/colors");
    expect(listAfterDelete.status).toBe(200);
    expect(
      listAfterDelete.body.data.colors.some((c) => c.colorId === colorId),
    ).toBe(false);
  });
});
