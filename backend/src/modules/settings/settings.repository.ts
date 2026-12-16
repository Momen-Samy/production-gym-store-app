import { eq } from "drizzle-orm";
import { db } from "../../config/database";
import { storeSettings } from "./settings.model";

export interface SettingsRepository {
  read(): Promise<unknown | null>;
  write(data: unknown): Promise<void>;
}

export class PostgresSettingsRepository implements SettingsRepository {
  async read(): Promise<unknown | null> {
    const [row] = await db
      .select({ data: storeSettings.data })
      .from(storeSettings)
      .where(eq(storeSettings.id, 1))
      .limit(1);
    return row?.data ?? null;
  }

  async write(data: unknown): Promise<void> {
    await db
      .insert(storeSettings)
      .values({ id: 1, data })
      .onConflictDoUpdate({
        target: storeSettings.id,
        set: { data, updatedAt: new Date() },
      });
  }
}
