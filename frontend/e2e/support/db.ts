import { createRequire } from "node:module";
import { E2E_DATABASE_URL } from "./env";

const backendRequire = createRequire(import.meta.resolve("@ox/backend/package.json"));
type PgClient = {
  connect(): Promise<void>;
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
  end(): Promise<void>;
};
const { Client } = backendRequire("pg") as {
  Client: new (options: { connectionString: string }) => PgClient;
};

export async function query<T extends Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  url = E2E_DATABASE_URL,
): Promise<T[]> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<T>(sql, params)).rows;
  } finally {
    await client.end();
  }
}

export async function variantStock(productTitle: string, size: string): Promise<number> {
  const [row] = await query<{ stock: number }>(
    `SELECT v.stock FROM shop_schema.product_variants v
     JOIN shop_schema.products p USING (product_id)
     WHERE p.title = $1 AND v.size = $2`,
    [productTitle, size],
  );
  if (!row) throw new Error(`No variant ${productTitle} / ${size}`);
  return Number(row.stock);
}

export async function latestResetToken(): Promise<string> {
  const [row] = await query<{ identifier: string }>(
    `SELECT identifier FROM shop_schema.verification
     WHERE identifier LIKE 'reset-password:%' ORDER BY created_at DESC LIMIT 1`,
  );
  if (!row) throw new Error("No password-reset token found");
  return row.identifier.slice("reset-password:".length);
}

export async function latestOrderId(): Promise<string> {
  const [row] = await query<{ order_id: string }>(
    "SELECT order_id FROM shop_schema.orders ORDER BY order_date DESC LIMIT 1",
  );
  if (!row) throw new Error("No orders");
  return row.order_id;
}
