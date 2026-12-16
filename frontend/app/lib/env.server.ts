export type AppEnv = {
  APP_URL: string;
  BACKEND_URL: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
};

export function getEnv(): AppEnv {
  return {
    APP_URL: process.env.APP_URL || "http://localhost:5173",
    BACKEND_URL: process.env.BACKEND_URL || "http://localhost:3000",
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY || undefined,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
  };
}
