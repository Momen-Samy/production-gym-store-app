import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { addresses } from "../../src/modules/addresses/addresses.model";
import { user } from "../../src/modules/auth/auth.model";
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

describe("Addresses & Guest Promotion (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  let testCityId: string;
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`addr-${runId}`);
    createdUserIds.push(adminCreds.userId);

    const [insertedCity] = await db
      .insert(cities)
      .values({
        cityName: `E2E-City-${runId}`,
        shippingPrice: "75.00",
        isActive: true,
      })
      .returning({ cityId: cities.cityId });

    if (!insertedCity) {
      throw new Error("Failed to seed test city");
    }
    testCityId = insertedCity.cityId;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db
        .delete(addresses)
        .where(inArray(addresses.customerId, createdUserIds));
    }
    await db.delete(cities).where(eq(cities.cityId, testCityId));
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("rejects unauthenticated access to /api/addresses", async () => {
    const client = new E2ECookieClient(server.baseUrl);
    const res = await client.get("/api/addresses");
    expect(res.status).toBe(401);
  });

  it("allows an anonymous guest to CRUD addresses and promotes them when signing up", async () => {
    const client = new E2ECookieClient(server.baseUrl);

    // 1. Sign in as anonymous guest
    const anonRes = await client.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    const anonUserId = anonRes.body.user.id;
    createdUserIds.push(anonUserId);

    // 2. Guest creates two addresses and updates one
    const create1 = await client.post<{
      success: true;
      data: { address: { addressId: string; name: string } };
    }>("/api/addresses", {
      address: "10 Nile St",
      name: "Guest Home",
      phone: "01011112222",
      cityId: testCityId,
    });
    expect(create1.status).toBe(201);
    const addrId1 = create1.body.data.address.addressId;
    expect(addrId1).toMatch(UUID_REGEX);

    const create2 = await client.post<{
      success: true;
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "20 Haram St",
      name: "Guest Temp",
      phone: "01033334444",
      cityId: testCityId,
    });
    expect(create2.status).toBe(201);
    const addrId2 = create2.body.data.address.addressId;
    expect(addrId2).toMatch(UUID_REGEX);
    expect(addrId2).not.toBe(addrId1);

    const update1 = await client.put<{
      success: true;
      data: { address: { name: string } };
    }>(`/api/addresses/${addrId1}`, { name: "Updated Home" });
    expect(update1.status).toBe(200);
    expect(update1.body.data.address.name).toBe("Updated Home");

    // Delete second address as guest
    const del2 = await client.delete(`/api/addresses/${addrId2}`);
    expect(del2.status).toBe(200);

    // 3. Guest signs up with email -> promotes guest and transfers addrId1
    const signUpRes = await client.post<{
      user: { id: string; isAnonymous: boolean };
    }>("/api/auth/sign-up/email", {
      name: "Promoted Shopper",
      email: `e2e-promoted-signup-${runId}@test.local`,
      password: "Password123!",
      phone: "01099998888",
    });
    expect(signUpRes.status).toBe(200);
    expect(signUpRes.body.user.isAnonymous).toBe(false);
    const realUserId = signUpRes.body.user.id;
    createdUserIds.push(realUserId);

    // 4. Verify promoted user still sees addrId1 via API (including cityName) & DB, and anon row is gone
    const listRes = await client.get<{
      success: true;
      data: {
        addresses: Array<{ addressId: string; name: string; cityName: string }>;
      };
    }>("/api/addresses");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.addresses).toHaveLength(1);
    expect(listRes.body.data.addresses[0]).toMatchObject({
      addressId: addrId1,
      name: "Updated Home",
      cityName: `E2E-City-${runId}`,
    });

    const [dbAddr] = await db
      .select({ customerId: addresses.customerId })
      .from(addresses)
      .where(
        and(
          eq(addresses.customerId, realUserId),
          eq(addresses.addressId, addrId1),
        ),
      );
    expect(dbAddr?.customerId).toBe(realUserId);

    const [oldAnon] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, anonUserId));
    expect(oldAnon).toBeUndefined();
  });

  it("transfers anonymous guest addresses when signing into an existing user account", async () => {
    const existingClient = new E2ECookieClient(server.baseUrl);
    const existingEmail = `e2e-existing-${runId}@test.local`;
    const password = "Password123!";

    const existingSignUp = await existingClient.post<{ user: { id: string } }>(
      "/api/auth/sign-up/email",
      {
        name: "Existing User",
        email: existingEmail,
        password,
        phone: "01055556666",
      },
    );
    expect(existingSignUp.status).toBe(200);
    const existingUserId = existingSignUp.body.user.id;
    createdUserIds.push(existingUserId);

    // Existing user already has a saved address
    const existingAddr = await existingClient.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "1 Existing St",
      name: "Existing Home",
      phone: "01055556666",
      cityId: testCityId,
    });
    expect(existingAddr.status).toBe(201);
    const existingAddrId = existingAddr.body.data.address.addressId;
    expect(existingAddrId).toMatch(UUID_REGEX);

    // Fresh guest session in another browser/jar also creates an address with its own UUID
    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    const anonUserId = anonRes.body.user.id;
    createdUserIds.push(anonUserId);

    const guestAddr = await guestClient.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "55 Maadi Corniche",
      name: "Guest Office",
      phone: "01077778888",
      cityId: testCityId,
    });
    expect(guestAddr.status).toBe(201);
    const guestAddrId = guestAddr.body.data.address.addressId;
    expect(guestAddrId).toMatch(UUID_REGEX);

    // Guest signs into existing account -> guest address retains its UUID and belongs to existing user
    const signInRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/email",
      {
        email: existingEmail,
        password,
      },
    );
    expect(signInRes.status).toBe(200);
    expect(signInRes.body.user.id).toBe(existingUserId);

    const listRes = await guestClient.get<{
      data: { addresses: Array<{ addressId: string; name: string; cityName: string }> };
    }>("/api/addresses");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.addresses).toHaveLength(2);
    expect(listRes.body.data.addresses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          addressId: existingAddrId,
          name: "Existing Home",
          cityName: `E2E-City-${runId}`,
        }),
        expect.objectContaining({
          addressId: guestAddrId,
          name: "Guest Office",
          cityName: `E2E-City-${runId}`,
        }),
      ]),
    );

    const [oldAnon] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, anonUserId));
    expect(oldAnon).toBeUndefined();
  });

  it("forbids admin access to /api/addresses and skips transferring guest addresses to an admin account", async () => {
    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    const anonUserId = anonRes.body.user.id;
    createdUserIds.push(anonUserId);

    const guestAddr = await guestClient.post<{
      data: { address: { addressId: string } };
    }>("/api/addresses", {
      address: "99 Admin Skip St",
      name: "Skip Addr",
      phone: "01012121212",
      cityId: testCityId,
    });
    expect(guestAddr.status).toBe(201);
    expect(guestAddr.body.data.address.addressId).toMatch(UUID_REGEX);

    // Sign into admin account from anonymous browser
    const adminSignIn = await guestClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });
    expect(adminSignIn.status).toBe(200);

    // Admin cannot access /api/addresses
    const adminAddrRes = await guestClient.get("/api/addresses");
    expect(adminAddrRes.status).toBe(403);

    // Guest address must NOT have been reassigned to adminCreds.userId
    const adminAddrs = await db
      .select({ customerId: addresses.customerId })
      .from(addresses)
      .where(eq(addresses.customerId, adminCreds.userId));
    expect(adminAddrs).toHaveLength(0);
  });
});
