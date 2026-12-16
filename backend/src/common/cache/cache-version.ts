import { eq, sql } from "drizzle-orm";
import { db } from "../../config/database";
import { storeSettings } from "../../modules/settings/settings.model";

export async function getCacheVersion(): Promise<number> {
  try {
    const [row] = await db
      .select({ cacheVersion: storeSettings.cacheVersion })
      .from(storeSettings)
      .where(eq(storeSettings.id, 1))
      .limit(1);
    return row?.cacheVersion ?? 1;
  } catch {
    return 1;
  }
}

export async function bumpCacheVersion(): Promise<number> {
  const [row] = await db
    .insert(storeSettings)
    .values({ id: 1, data: {}, cacheVersion: 2, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: {
        cacheVersion: sql`${storeSettings.cacheVersion} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning({ cacheVersion: storeSettings.cacheVersion });
  return row?.cacheVersion ?? 1;
}
