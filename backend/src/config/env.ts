import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const emptyStringToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalNonEmptyString = z.preprocess(
  emptyStringToUndefined,
  z.string().trim().min(1).optional(),
);

const optionalHttpUrl = z.preprocess(
  emptyStringToUndefined,
  z
    .string()
    .trim()
    .url()
    .refine(
      (value) => value.startsWith("https://") || value.startsWith("http://"),
      "Must be an http(s) URL",
    )
    .optional(),
);

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DB_USER: z.string().min(1, "DB_USER is required"),
  DB_HOST: z.string().min(1, "DB_HOST is required"),
  DB_NAME: z.string().min(1, "DB_NAME is required"),
  DB_PASSWORD: z.string().min(1, "DB_PASSWORD is required"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters long"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().min(8).optional(),
  RESEND_API_KEY: optionalNonEmptyString,
  EMAIL_FROM: optionalNonEmptyString,
  LOGO_URL: optionalHttpUrl,
  BACKGROUND_HERO: optionalHttpUrl,
  R2_ACCOUNT_ID: z.string().trim().min(1, "R2_ACCOUNT_ID is required"),
  R2_ACCESS_KEY_ID: z.string().trim().min(1, "R2_ACCESS_KEY_ID is required"),
  R2_SECRET_ACCESS_KEY: z.string().min(1, "R2_SECRET_ACCESS_KEY is required"),
  R2_BUCKET_NAME: z.string().trim().min(1, "R2_BUCKET_NAME is required"),
  R2_PUBLIC_BASE_URL: z
    .string()
    .trim()
    .url("R2_PUBLIC_BASE_URL must be a valid URL")
    .refine(
      (value) => value.startsWith("https://") || value.startsWith("http://"),
      "R2_PUBLIC_BASE_URL must be an http(s) URL",
    ),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

export type Env = z.infer<typeof envSchema>;
export const env: Env = parsedEnv.data;
