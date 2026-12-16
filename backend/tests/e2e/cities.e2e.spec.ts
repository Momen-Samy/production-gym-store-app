import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { cities } from "../../src/modules/cities/cities.model";
import {
  createAdminTestUser,
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Cities Module (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdCityIds: string[] = [];
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`cities-${runId}`);
    createdUserIds.push(adminCreds.userId);
  });

  afterAll(async () => {
    if (createdCityIds.length > 0) {
      await db.delete(cities).where(inArray(cities.cityId, createdCityIds));
    }
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("allows admin CRUD on cities while restricting guests and regular users to active read-only endpoints", async () => {
    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    const cityName = `E2E-Alexandria-${runId}`;
    const createRes = await adminClient.post<{
      success: true;
      data: {
        city: {
          cityId: string;
          cityName: string;
          shippingPrice: string;
          isActive: boolean;
        };
      };
    }>("/api/cities", {
      cityName,
      shippingPrice: 110,
      isActive: true,
    });
    expect(createRes.status).toBe(201);
    const cityId = createRes.body.data.city.cityId;
    expect(cityId).toMatch(UUID_REGEX);
    createdCityIds.push(cityId);

    // Public and anonymous guest can read active city
    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    createdUserIds.push(anonRes.body.user.id);

    const guestList = await guestClient.get<{
      data: { cities: Array<{ cityId: string; cityName: string }> };
    }>("/api/cities");
    expect(guestList.status).toBe(200);
    expect(guestList.body.data.cities.some((c) => c.cityId === cityId)).toBe(
      true,
    );

    const guestDetail = await guestClient.get<{
      data: { city: { shippingPrice: string } };
    }>(`/api/cities/${cityId}`);
    expect(guestDetail.status).toBe(200);
    expect(guestDetail.body.data.city.shippingPrice).toBe("110.00");

    const invalidIdRes = await guestClient.get("/api/cities/not-a-uuid");
    expect(invalidIdRes.status).toBe(400);

    // Anonymous guest is rejected by requireAuth (401) on admin mutations
    const guestCreate = await guestClient.post("/api/cities", {
      cityName: `Blocked-${runId}`,
    });
    expect(guestCreate.status).toBe(401);

    // Unauthenticated caller cannot mutate cities (401)
    const publicClient = new E2ECookieClient(server.baseUrl);
    const unauthCreate = await publicClient.post("/api/cities", {
      cityName: `Blocked-Public-${runId}`,
    });
    expect(unauthCreate.status).toBe(401);

    // Admin updates city and then soft-deletes it
    const updateRes = await adminClient.put<{
      data: { city: { shippingPrice: string } };
    }>(`/api/cities/${cityId}`, { shippingPrice: 135 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.city.shippingPrice).toBe("135.00");

    const delRes = await adminClient.delete<{
      data: { city: { isActive: boolean } };
    }>(`/api/cities/${cityId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.city.isActive).toBe(false);

    // Guest can no longer see deactivated city, while admin still can
    const guestAfterDelete = await guestClient.get(`/api/cities/${cityId}`);
    expect(guestAfterDelete.status).toBe(404);

    const adminAfterDelete = await adminClient.get(`/api/cities/${cityId}`);
    expect(adminAfterDelete.status).toBe(200);
  });
});
