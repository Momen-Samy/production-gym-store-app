import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../../src/config/database";
import { bundles, products } from "../../src/modules/catalog/catalog.model";
import {
  createAdminTestUser,
  deleteUsersByIds,
  E2ECookieClient,
  startE2EServer,
  type E2EServerHandle,
} from "../helpers/e2e-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Reviews Module (E2E)", () => {
  const runId = randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  let testProductId: string;
  let testBundleId: string;
  let adminCreds: { userId: string; email: string; password: string };
  let server: E2EServerHandle;

  beforeAll(async () => {
    server = await startE2EServer();
    adminCreds = await createAdminTestUser(`reviews-${runId}`);
    createdUserIds.push(adminCreds.userId);

    const [insertedProduct] = await db
      .insert(products)
      .values({
        title: `E2E Review Product ${runId}`,
        description: "Reviewable product",
        price: "300.00",
        collection: "unique",
        isActive: true,
      })
      .returning({ productId: products.productId });

    const [insertedBundle] = await db
      .insert(bundles)
      .values({
        title: `E2E Review Bundle ${runId}`,
        description: "Reviewable bundle",
        price: "500.00",
        collection: "legacy",
        isActive: true,
      })
      .returning({ bundleId: bundles.bundleId });

    if (!insertedProduct || !insertedBundle) {
      throw new Error("Failed to seed product/bundle for reviews E2E");
    }

    testProductId = insertedProduct.productId;
    testBundleId = insertedBundle.bundleId;
  });

  afterAll(async () => {
    await db.delete(bundles).where(eq(bundles.bundleId, testBundleId));
    await db.delete(products).where(eq(products.productId, testProductId));
    await deleteUsersByIds(createdUserIds);
    await server.close();
    await closeDatabase();
  });

  it("blocks anonymous guests from writing or listing /me reviews, and supports full registered user + admin review flows", async () => {
    // 1. Anonymous guest can read public reviews, but gets 401 on mutations & /me
    const guestClient = new E2ECookieClient(server.baseUrl);
    const anonRes = await guestClient.post<{ user: { id: string } }>(
      "/api/auth/sign-in/anonymous",
      {},
    );
    expect(anonRes.status).toBe(200);
    createdUserIds.push(anonRes.body.user.id);

    const guestPublicRead = await guestClient.get<{
      data: { reviews: unknown[] };
    }>(`/api/reviews/products/${testProductId}`);
    expect(guestPublicRead.status).toBe(200);

    const guestPost = await guestClient.post(
      `/api/reviews/products/${testProductId}`,
      { rating: 5, comment: "Guest attempt" },
    );
    expect(guestPost.status).toBe(401);

    const guestMe = await guestClient.get("/api/reviews/me");
    expect(guestMe.status).toBe(401);

    // 2. Registered user creates and fetches /me reviews for product & bundle
    const userClient = new E2ECookieClient(server.baseUrl);
    const userSignUp = await userClient.post<{ user: { id: string } }>(
      "/api/auth/sign-up/email",
      {
        name: "Reviewer",
        email: `e2e-reviewer-${runId}@test.local`,
        password: "Password123!",
        phone: "01022223333",
      },
    );
    expect(userSignUp.status).toBe(200);
    createdUserIds.push(userSignUp.body.user.id);

    const prodReviewRes = await userClient.post<{
      data: { review: { reviewsId: string; rating: number } };
    }>(`/api/reviews/products/${testProductId}`, {
      rating: 5,
      comment: "Great quality!",
    });
    expect(prodReviewRes.status).toBe(201);
    const prodReviewId = prodReviewRes.body.data.review.reviewsId;
    expect(prodReviewId).toMatch(UUID_REGEX);

    const bundleReviewRes = await userClient.post<{
      data: { review: { reviewsId: string } };
    }>(`/api/reviews/bundles/${testBundleId}`, {
      rating: 4,
      comment: "Good value",
    });
    expect(bundleReviewRes.status).toBe(201);
    const bundleReviewId = bundleReviewRes.body.data.review.reviewsId;
    expect(bundleReviewId).toMatch(UUID_REGEX);

    const myReviewsRes = await userClient.get<{
      data: {
        productReviews: Array<{ reviewsId: string }>;
        bundleReviews: Array<{ reviewsId: string }>;
      };
    }>("/api/reviews/me");
    expect(myReviewsRes.status).toBe(200);
    expect(myReviewsRes.body.data.productReviews).toHaveLength(1);
    expect(myReviewsRes.body.data.bundleReviews).toHaveLength(1);

    // 3. Another registered user cannot delete owner's review (404)
    const otherClient = new E2ECookieClient(server.baseUrl);
    const otherSignUp = await otherClient.post<{ user: { id: string } }>(
      "/api/auth/sign-up/email",
      {
        name: "Other User",
        email: `e2e-other-rev-${runId}@test.local`,
        password: "Password123!",
        phone: "01044445555",
      },
    );
    expect(otherSignUp.status).toBe(200);
    createdUserIds.push(otherSignUp.body.user.id);

    const nonOwnerDelete = await otherClient.delete(
      `/api/reviews/products/${testProductId}/${prodReviewId}`,
    );
    expect(nonOwnerDelete.status).toBe(404);

    // 4. Owner deletes bundle review; admin deletes product review
    const ownerDelete = await userClient.delete(
      `/api/reviews/bundles/${testBundleId}/${bundleReviewId}`,
    );
    expect(ownerDelete.status).toBe(200);

    const adminClient = new E2ECookieClient(server.baseUrl);
    await adminClient.post("/api/auth/sign-in/email", {
      email: adminCreds.email,
      password: adminCreds.password,
    });

    const adminDelete = await adminClient.delete(
      `/api/reviews/products/${testProductId}/${prodReviewId}`,
    );
    expect(adminDelete.status).toBe(200);
  });
});
