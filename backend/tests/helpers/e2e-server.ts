import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray } from "drizzle-orm";
import { createApp } from "../../src/app";
import { db } from "../../src/config/database";
import { env } from "../../src/config/env";
import { account, user } from "../../src/modules/auth/auth.model";

export interface E2EServerHandle {
  baseUrl: string;
  close: () => Promise<void>;
}

export interface ApiResponse<T = unknown> {
  status: number;
  headers: Headers;
  body: T;
}

export async function startE2EServer(): Promise<E2EServerHandle> {
  const app = createApp();

  const server = await new Promise<Server>((resolve, reject) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
    srv.on("error", reject);
  });

  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind ephemeral E2E server port");
  }

  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export class E2ECookieClient {
  private readonly cookies = new Map<string, string>();

  constructor(private readonly baseUrl: string) {}

  private absorbSetCookies(headers: Headers): void {
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [];

    for (const rawCookie of setCookies) {
      const parts = rawCookie.split(";").map((part) => part.trim());
      const nameValue = parts[0];
      if (!nameValue) {
        continue;
      }

      const eqIndex = nameValue.indexOf("=");
      if (eqIndex <= 0) {
        continue;
      }

      const name = nameValue.slice(0, eqIndex);
      const value = nameValue.slice(eqIndex + 1);

      const maxAgePart = parts.find((p) => p.toLowerCase().startsWith("max-age="));
      const maxAge = maxAgePart ? Number(maxAgePart.split("=")[1]) : undefined;

      if (value === "" || maxAge === 0) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  private buildCookieHeader(): string | undefined {
    if (this.cookies.size === 0) {
      return undefined;
    }
    return [...this.cookies.entries()]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
  }

  public hasCookie(namePrefix: string): boolean {
    for (const key of this.cookies.keys()) {
      if (key === namePrefix || key.startsWith(namePrefix)) {
        return true;
      }
    }
    return false;
  }

  public clearCookies(): void {
    this.cookies.clear();
  }

  public async request<T = any>(
    method: string,
    path: string,
    options?: {
      body?: unknown;
      formData?: FormData;
      headers?: Record<string, string>;
    },
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      Origin: env.BETTER_AUTH_URL,
      ...(options?.headers ?? {}),
    };

    const cookieHeader = this.buildCookieHeader();
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
    }

    let requestBody: BodyInit | undefined;
    if (options?.formData) {
      requestBody = options.formData;
    } else if (options?.body !== undefined) {
      headers["Content-Type"] = "application/json";
      requestBody = JSON.stringify(options.body);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
    });

    this.absorbSetCookies(response.headers);

    const text = await response.text();
    let parsed: unknown = null;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    return {
      status: response.status,
      headers: response.headers,
      body: parsed as T,
    };
  }

  public get<T = any>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path);
  }

  public post<T = any>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, body !== undefined ? { body } : undefined);
  }

  public put<T = any>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, body !== undefined ? { body } : undefined);
  }

  public delete<T = any>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path);
  }

  public postForm<T = any>(
    path: string,
    formData: FormData,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, { formData });
  }

  public putForm<T = any>(
    path: string,
    formData: FormData,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, { formData });
  }
}

export async function createAdminTestUser(
  runId: string,
): Promise<{ userId: string; email: string; password: string }> {
  const userId = randomUUID();
  const email = `e2e-admin-${runId}@test.local`;
  const password = "AdminPassword123!";
  const hashedPassword = await hashPassword(password);

  await db.insert(user).values({
    id: userId,
    name: "E2E Admin",
    email,
    emailVerified: true,
    phone: "01000000001",
    role: "admin",
    isAnonymous: false,
  });

  await db.insert(account).values({
    id: randomUUID(),
    accountId: userId,
    providerId: "credential",
    userId,
    password: hashedPassword,
  });

  return { userId, email, password };
}

export async function deleteUsersByIds(userIds: readonly string[]): Promise<void> {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return;
  }
  await db.delete(user).where(inArray(user.id, uniqueIds));
}

export async function deleteUserByEmail(email: string): Promise<void> {
  await db.delete(user).where(eq(user.email, email.toLowerCase()));
}
