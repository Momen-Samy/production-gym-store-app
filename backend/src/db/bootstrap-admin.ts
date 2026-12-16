/**
 * Creates the admin account from ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD
 * when no user with that email exists. Safe to run on every deploy: it never
 * changes or deletes an existing user. Skips quietly when either variable is unset.
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../config/database";
import { env } from "../config/env";
import { account, user } from "../modules/auth/auth.model";

async function main(): Promise<void> {
  if (!env.ADMIN_BOOTSTRAP_EMAIL || !env.ADMIN_BOOTSTRAP_PASSWORD) {
    console.info("[Admin] ADMIN_BOOTSTRAP_EMAIL/PASSWORD not set; skipping.");
    return;
  }

  const email = env.ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existing) {
    console.info("[Admin] Admin account already exists.");
    return;
  }

  const password = await hashPassword(env.ADMIN_BOOTSTRAP_PASSWORD);
  await db.transaction(async (tx) => {
    const userId = randomUUID();
    await tx.insert(user).values({
      id: userId,
      name: "Admin",
      email,
      emailVerified: true,
      role: "admin",
      isAnonymous: false,
    });
    await tx.insert(account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password,
    });
  });
  console.info(`[Admin] Created admin account ${email}.`);
}

main()
  .catch((err: unknown) => {
    console.error("[Admin] Bootstrap failed:", err);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
