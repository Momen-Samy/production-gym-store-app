/**
 * Ensures all 27 Egyptian governorates exist in `shop_schema.cities`.
 * Idempotent and safe on every deploy: existing cities (matched case-insensitively)
 * keep their shipping prices and `isActive` flags.
 */
import { closeDatabase, db } from "../config/database";
import { cities } from "../modules/cities/cities.model";
import { EGYPT_CITIES } from "./egypt-cities";

async function main(): Promise<void> {
  const existing = await db
    .select({ cityName: cities.cityName })
    .from(cities);
  const existingLower = new Set(existing.map((c) => c.cityName.trim().toLowerCase()));
  const missing = EGYPT_CITIES.filter(
    (c) => !existingLower.has(c.cityName.trim().toLowerCase()),
  );

  if (missing.length === 0) {
    console.info("[Cities] All Egypt governorates already exist.");
    return;
  }

  const inserted = await db
    .insert(cities)
    .values(missing)
    .onConflictDoNothing({ target: cities.cityName })
    .returning({ cityId: cities.cityId });

  console.info(`[Cities] Seeded ${inserted.length} Egypt governorates.`);
}

main()
  .catch((err: unknown) => {
    console.error("[Cities] Bootstrap failed:", err);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
