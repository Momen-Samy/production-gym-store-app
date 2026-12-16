# OX Gym Store (v1.0.0)

A production cash-on-delivery (COD) e-commerce platform for lifting gear in Egypt.

## Architecture

OX Gym Store is a `pnpm` workspace monorepo packaged as a single Docker image:

- **`backend/` (`@ox/backend`)**: Express 5 API, PostgreSQL 18 with Drizzle ORM, Better Auth, Cloudflare R2 media storage, and Resend transactional email. All API endpoints live under `/api`.
- **`frontend/` (`@ox/frontend`)**: Server-rendered React Router v8 storefront and admin dashboard styled with Tailwind CSS v4 and built with Vite 8.

In production, a single Node 24 process (`frontend/server.mjs`) serves `/api/*` and `/up` via Express and routes all remaining requests to the SSR React Router application.

## Key Features

### Storefront
- CMS-configurable hero carousel, brand logo, and "Why OX" section
- Products and bundles catalog with filtering, stock indicators, and per-item size/color selection for bundles
- Cash-on-delivery checkout for both guest and authenticated shoppers
- Shareable guest order tracking links (`/order/:token`) and customer order management
- Verified product reviews, saved Egypt shipping addresses, and generated `sitemap.xml` / `robots.txt`

### Admin Panel (`/admin`)
- Dashboard overview, order lifecycle management (stock is decremented on delivery and restored on return)
- Product, variant, bundle, and color swatch management with Cloudflare R2 image uploads
- Egypt governorate/city shipping rate management, review moderation, and user administration
- Store settings management (logo, hero images, "Why OX" items, contact/social links, return & exchange policies, shipping thresholds, and order rules)

### Operations & Security
- Better Auth HttpOnly cookie sessions with per-IP rate limiting (honouring `TRUST_PROXY`)
- Optional Cloudflare Turnstile verification on checkout
- Automatic database migrations plus idempotent admin account and Egypt cities bootstrap on container startup (`docker-entrypoint.sh`)
- Nightly `pg_dump` backups to a private Cloudflare R2 bucket (`config/backup.sh`)

## Project Structure

```text
.
├── backend/                # Express 5 API, Drizzle schema/migrations, unit & API e2e tests
├── frontend/               # React Router v8 SSR storefront, admin panel, Playwright e2e tests
├── config/
│   ├── deploy.yml          # Kamal 2 production deployment configuration
│   └── backup.sh           # Nightly PostgreSQL backup script to Cloudflare R2
├── .kamal/
│   └── secrets.example     # Production secret template for Kamal
├── Dockerfile              # Multi-stage Node 24 production image
├── docker-compose.yml      # Local Postgres & production container compose setup
├── docker-entrypoint.sh    # Runs migrations, bootstraps admin & cities, starts server
├── DEPLOY.md               # Step-by-step DigitalOcean + Kamal deployment guide
├── package.json            # Root workspace scripts
└── pnpm-workspace.yaml     # Workspace package definition
```

## Prerequisites

- **Node.js** `>= 24` (see `.nvmrc`)
- **pnpm** (`corepack enable`)
- **Docker** or **Podman** (for local PostgreSQL and container builds)

## Local Development

```bash
corepack enable
pnpm install
cp backend/.env.example backend/.env   # Fill in BETTER_AUTH_SECRET, passwords, and R2 credentials
docker compose up -d db                # Starts Postgres on localhost:5433
pnpm db:migrate
pnpm db:seed                           # Populates demo data (wipes local DB; refuses in production)
pnpm dev                               # API on :3000, storefront on http://localhost:5173
```

In development, Vite proxies `/api` requests to the Express API (`frontend/vite.config.ts`). When `RESEND_API_KEY` is omitted, password-reset links are logged in the backend console.

## Running the Production Image Locally

```bash
docker compose up --build              # Serves the full app on http://localhost:3000 with Postgres
```

On startup, `docker-entrypoint.sh` applies database migrations, ensures the admin account from `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` exists, and seeds Egypt shipping cities if missing. It never seeds demo catalog data.

## Scripts Reference

| Command | Description |
| --- | --- |
| `pnpm dev` | Run backend and frontend dev servers in parallel |
| `pnpm build` | Typecheck and build both `@ox/backend` and `@ox/frontend` |
| `pnpm start` | Start the compiled production server (`frontend/server.mjs`) |
| `pnpm typecheck` | Run TypeScript typechecking across all workspace packages |
| `pnpm lint` | Run Biome checks and no-comments check on `@ox/frontend` |
| `pnpm test` | Run backend unit test suites (Jest) |
| `pnpm test:e2e` | Run Playwright browser tests against a production build (requires local DB) |
| `pnpm --filter @ox/backend test:e2e` | Run backend API end-to-end tests |
| `pnpm db:migrate` | Apply Drizzle database migrations |
| `pnpm db:seed` | Reset and seed local demo data (refuses in production) |
| `pnpm db:reset` | Drop schemas, re-run migrations, and seed local demo data |
| `pnpm --filter @ox/backend generate` | Generate a new Drizzle migration after schema changes |

## API Endpoints Overview

> Browser requests to `/api` must include `credentials: "include"` so Better Auth's HttpOnly session cookie is sent and stored.

- `GET /up` — Liveness probe for `kamal-proxy`
- `GET /api/health` — Database connectivity health check
- `GET /api/cache-version` — Catalog cache version
- `/api/auth/*` — Better Auth endpoints (sign-up, sign-in, guest sessions, password reset)
- `/api/products`, `/api/bundles`, `/api/colors` — Product catalog, bundles, and color swatches
- `/api/cities`, `/api/addresses` — Egypt shipping cities and customer addresses
- `/api/orders` — Checkout, order tracking, customer edits, and admin order management
- `/api/reviews` — Product reviews and moderation
- `/api/settings`, `/api/admin/settings` — Public store settings and admin settings updates

## Deployment

Production deployment targets a DigitalOcean Droplet using Kamal 2, Cloudflare R2, and Resend. See [DEPLOY.md](./DEPLOY.md) for the complete setup, deployment, backup, and restore instructions.
