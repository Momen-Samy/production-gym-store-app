# Cached Assets & Proxy/Cloudflare Caching Inventory

This document lists all static assets, images, icons, fonts, bundles, R2 media URLs, SEO endpoints, and API routes configured for browser, proxy (`cloudflared`), and Cloudflare CDN caching, along with how `304 Not Modified` responses were eliminated.

---

## 1. Static Images (`frontend/public/`)

Served by Cloudflare Workers Static Assets (`frontend/public/_headers`) and Vite dev middleware (`frontend/vite.config.ts`).

| Name | File Path | Public Link | `Cache-Control` | `CDN-Cache-Control` / `Cloudflare-CDN-Cache-Control` | Size |
| --- | --- | --- | --- | --- | --- |
| Hero Banner | `frontend/public/hero.jpeg` | `/hero.jpeg` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 550,089 bytes |
| Why OX Photo | `frontend/public/images/why-ox.jpg` | `/images/why-ox.jpg` | `public, max-age=31536000, immutable` | `public, max-age=31536000` (1 year) | 98,791 bytes |
| Store Logo SVG | `frontend/public/images/logo.svg` | `/images/logo.svg` | `public, max-age=31536000, immutable` | `public, max-age=31536000` (1 year) | 16,439 bytes |
| Product Placeholder SVG | `frontend/public/images/placeholder.svg` | `/images/placeholder.svg` | `public, max-age=31536000, immutable` | `public, max-age=31536000` (1 year) | 411 bytes |
| Open Graph Default Image | `frontend/public/og-default.png` | `/og-default.png` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 60,247 bytes |

---

## 2. Optimized Empty Orders Banner Photos (`frontend/public/images/empty-orders/`)

Moved from uncached external R2 raw JPEGs (~4.0 MB total, 6x `304` responses) to optimized local WebP assets (~270 KB total, 1-year immutable browser + Cloudflare/proxy cache) referenced in `frontend/app/components/account/empty-orders-banner.tsx`.

| Name | File Path | Public Link | Original R2 Link (Before) | Size (Before -> After) | `Cache-Control` | `CDN-Cache-Control` / `Cloudflare-CDN-Cache-Control` |
| --- | --- | --- | --- | --- | --- | --- |
| Empty Orders Photo 1 | `frontend/public/images/empty-orders/1.webp` | `/images/empty-orders/1.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/1.jpeg | 574,349 B -> 38,582 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |
| Empty Orders Photo 2 | `frontend/public/images/empty-orders/2.webp` | `/images/empty-orders/2.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/2.jpeg | 726,264 B -> 51,244 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |
| Empty Orders Photo 3 | `frontend/public/images/empty-orders/3.webp` | `/images/empty-orders/3.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/3.jpeg | 704,603 B -> 48,074 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |
| Empty Orders Photo 4 | `frontend/public/images/empty-orders/4.webp` | `/images/empty-orders/4.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/4.jpeg | 727,082 B -> 50,528 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |
| Empty Orders Photo 5 | `frontend/public/images/empty-orders/5.webp` | `/images/empty-orders/5.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/5.jpeg | 722,407 B -> 52,014 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |
| Empty Orders Photo 6 | `frontend/public/images/empty-orders/6.webp` | `/images/empty-orders/6.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/circular-user-profile/6.jpeg | 553,658 B -> 29,840 B | `public, max-age=31536000, immutable` | `public, max-age=31536000` |

---

## 3. Icons & Web App Manifest (`frontend/public/`)

| Name | File Path | Public Link | `Cache-Control` | `CDN-Cache-Control` / `Cloudflare-CDN-Cache-Control` | Size |
| --- | --- | --- | --- | --- | --- |
| Favicon ICO | `frontend/public/favicon.ico` | `/favicon.ico` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 15,086 bytes |
| Favicon SVG | `frontend/public/favicon.svg` | `/favicon.svg` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 16,495 bytes |
| Apple Touch Icon | `frontend/public/apple-touch-icon.png` | `/apple-touch-icon.png` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 21,729 bytes |
| App Icon 192x192 | `frontend/public/icon-192.png` | `/icon-192.png` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 23,438 bytes |
| App Icon 512x512 | `frontend/public/icon-512.png` | `/icon-512.png` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 22,122 bytes |
| Maskable App Icon 512x512 | `frontend/public/icon-maskable-512.png` | `/icon-maskable-512.png` | `public, max-age=2592000, immutable` | `public, max-age=2592000` (30 days) | 16,394 bytes |
| Web App Manifest | `frontend/public/manifest.webmanifest` | `/manifest.webmanifest` | `public, max-age=86400, stale-while-revalidate=3600` | `public, max-age=86400` (1 day) | 668 bytes |

---

## 4. Built Vite Content-Hashed Bundles (`frontend/build/client/assets/`)

All production JavaScript chunks, CSS stylesheets, and manifest chunks generated by `react-router build` (112 files in `frontend/build/client/assets/`, including `entry.client-DKUR6KkQ.js`, `root-5Y_Wj18O.css`, `root-C_pgLM6p.js`, `manifest-71bb656f.js`, and route/component chunks) carry content hashes in their filenames and are served under `/assets/*`:

- **Path Pattern**: `/assets/*`
- **Browser Cache**: `Cache-Control: public, max-age=31536000, immutable` (1 year)
- **Proxy / CDN Cache**: `CDN-Cache-Control: public, max-age=31536000`, `Cloudflare-CDN-Cache-Control: public, max-age=31536000`

---

## 5. SEO Endpoints (`frontend/app/routes/`)

| Name | File Path | Public Link | `Cache-Control` | `CDN-Cache-Control` / `Cloudflare-CDN-Cache-Control` |
| --- | --- | --- | --- | --- |
| Robots.txt | `frontend/app/routes/robots.ts` | `/robots.txt` | `public, max-age=3600, stale-while-revalidate=86400` | `public, max-age=86400` |
| Sitemap XML | `frontend/app/routes/sitemap.ts` | `/sitemap.xml` | `public, max-age=3600, stale-while-revalidate=86400` | `public, max-age=86400` |

---

## 6. External Fonts (`frontend/app/root.tsx`)

| Name | Source | Link | Notes |
| --- | --- | --- | --- |
| Google Fonts Stylesheet (`Inter`) | `frontend/app/root.tsx` | https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap | Served by Google Fonts CDN with `preconnect` hints |
| Google Fonts Font Files (`woff2`) | `frontend/app/root.tsx` | https://fonts.gstatic.com | Preconnected with `crossOrigin="anonymous"`; Google serves immutable `woff2` files |

---

## 7. Cloudflare R2 Product & Bundle Images (`backend/src/common/services/r2-storage.service.ts`)

All uploaded product and bundle WebP images are stored in Cloudflare R2 with `CacheControl: "public, max-age=31536000, immutable"` (1 year).

### Product Images (24) — `backend/data/product_images_202612111453.json`

| # | Product Name | Position | R2 Key | Public URL |
| --- | --- | --- | --- | --- |
| 1 | Figure-8 Straps | 1 | `products/7c95e47e-a0ad-4ad0-8960-c5b980fe6511.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/7c95e47e-a0ad-4ad0-8960-c5b980fe6511.webp |
| 2 | Figure-8 Straps | 2 | `products/e1177de1-8099-4c5f-aa04-f9d9bb97d370.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/e1177de1-8099-4c5f-aa04-f9d9bb97d370.webp |
| 3 | Figure-8 Straps | 3 | `products/0b746046-5ca5-48d1-874b-b80b01889ffe.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/0b746046-5ca5-48d1-874b-b80b01889ffe.webp |
| 4 | Figure-8 Straps | 4 | `products/18b430e5-6270-4928-b61d-f3f67656287f.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/18b430e5-6270-4928-b61d-f3f67656287f.webp |
| 5 | Figure-8 Straps | 5 | `products/aa6e05ec-1847-4acc-a0c5-73d6a3385d10.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/aa6e05ec-1847-4acc-a0c5-73d6a3385d10.webp |
| 6 | Figure-8 Straps | 6 | `products/60d4c336-bd46-4676-8695-b5fd7bb280e3.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/60d4c336-bd46-4676-8695-b5fd7bb280e3.webp |
| 7 | Figure-8 Straps | 7 | `products/26376980-3122-44d0-8e8b-ea43bd9e87b7.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/26376980-3122-44d0-8e8b-ea43bd9e87b7.webp |
| 8 | Figure-8 Straps | 8 | `products/f99f0908-df23-469a-bb36-45e49d50c19e.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/f99f0908-df23-469a-bb36-45e49d50c19e.webp |
| 9 | ELBOW WRAPS (PAIR) | 1 | `products/aa463592-8536-45fb-8588-8d16564a1b1b.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/aa463592-8536-45fb-8588-8d16564a1b1b.webp |
| 10 | ELBOW WRAPS (PAIR) | 2 | `products/273a8d13-e098-4cac-ab84-d135c2edbfe6.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/273a8d13-e098-4cac-ab84-d135c2edbfe6.webp |
| 11 | ELBOW WRAPS (PAIR) | 3 | `products/63b0d7ad-4da7-4187-9395-05707c940a59.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/63b0d7ad-4da7-4187-9395-05707c940a59.webp |
| 12 | ELBOW WRAPS (PAIR) | 4 | `products/cbc5d2ab-5651-466d-b75b-73b4dfb0a613.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/cbc5d2ab-5651-466d-b75b-73b4dfb0a613.webp |
| 13 | ELBOW WRAPS (PAIR) | 5 | `products/057a1b78-319a-4cf6-bf52-af47b41556c4.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/057a1b78-319a-4cf6-bf52-af47b41556c4.webp |
| 14 | ELBOW WRAPS (PAIR) | 6 | `products/03af4300-af9d-455c-9e12-ade8e0c49d77.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/03af4300-af9d-455c-9e12-ade8e0c49d77.webp |
| 15 | ELBOW WRAPS (PAIR) | 7 | `products/94ce6182-bc53-4e7c-b9bb-24d523f4b2c2.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/94ce6182-bc53-4e7c-b9bb-24d523f4b2c2.webp |
| 16 | KNEE WRAPS (PAIR) | 1 | `products/2beeaed4-216f-4a01-9289-460316aa96b9.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/2beeaed4-216f-4a01-9289-460316aa96b9.webp |
| 17 | KNEE WRAPS (PAIR) | 2 | `products/b8b5faaa-22ae-4b05-ba68-c8d29f690a1e.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/b8b5faaa-22ae-4b05-ba68-c8d29f690a1e.webp |
| 18 | KNEE WRAPS (PAIR) | 3 | `products/ea994b1c-e51c-46e8-802d-ab86bdf2ad4a.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/ea994b1c-e51c-46e8-802d-ab86bdf2ad4a.webp |
| 19 | KNEE WRAPS (PAIR) | 4 | `products/44c9fdc5-bbf0-42db-a70e-b3bdc4223a85.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/44c9fdc5-bbf0-42db-a70e-b3bdc4223a85.webp |
| 20 | KNEE WRAPS (PAIR) | 5 | `products/80087c99-e459-4f12-a811-c2cc6f0f6468.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/80087c99-e459-4f12-a811-c2cc6f0f6468.webp |
| 21 | KNEE WRAPS (PAIR) | 6 | `products/1e983939-de00-49d3-9320-47dbe390c19f.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/1e983939-de00-49d3-9320-47dbe390c19f.webp |
| 22 | WRIST WRAPS (PAIR) | 1 | `products/d50e67d0-25c1-4099-9160-9f2e621af210.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/d50e67d0-25c1-4099-9160-9f2e621af210.webp |
| 23 | WRIST WRAPS (PAIR) | 2 | `products/38967e66-ee72-4720-a4e4-f51c25f94d66.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/38967e66-ee72-4720-a4e4-f51c25f94d66.webp |
| 24 | HAND CUFFS (2 PIECES) | 1 | `products/7da580f3-bd3e-49cc-8281-d631e4bda6a4.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/products/7da580f3-bd3e-49cc-8281-d631e4bda6a4.webp |

### Bundle Images (2) — `backend/data/bundle_images.json`

| # | Bundle Name | Position | R2 Key | Public URL |
| --- | --- | --- | --- | --- |
| 1 | HER Power Bundle | 1 | `bundles/68521f28-7b42-4b53-a0c3-11645e2bd3c9.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/bundles/68521f28-7b42-4b53-a0c3-11645e2bd3c9.webp |
| 2 | All Wraps Bundle | 1 | `bundles/49f2d1be-108d-4594-a71a-3a8949bfc41f.webp` | https://pub-c9f12f5796024d218fea012d847be7b0.r2.dev/bundles/49f2d1be-108d-4594-a71a-3a8949bfc41f.webp |

---

## 8. Public Read API Endpoints & Persistent Cache Invalidation (`backend/src/`)

Configured with `app.set("etag", false)` (eliminating Express default weak `ETag` `304` revalidation) and `publicReadCache(3600, 86400)` (`backend/src/common/middlewares/cache-control.ts`) backed by `shop_schema.store_settings.cache_version` (`backend/src/common/cache/cache-version.ts`):

- `GET /api/cache-version` returns the current persisted `cacheVersion` (`Cache-Control: private, no-store`).
- Whenever an admin creates, updates, or deletes products, bundles, cities, colors, settings, or moderates reviews—or when stock changes on order delivery/return—the backend atomically increments `cacheVersion` in Postgres.
- For non-admin requests with a matching `?v=<cacheVersion>`: `Cache-Control: private, max-age=3600, stale-while-revalidate=86400`, `ETag: "v<cacheVersion>"`, `X-Cache-Version: <cacheVersion>`, and `Vary: Cookie`.
- For non-admin requests without `?v=<cacheVersion>` (or stale `?v=`): `Cache-Control: private, no-cache` + `ETag: "v<cacheVersion>"` so stale requests revalidate immediately instead of serving outdated admin data.
- For admin requests (`role === "admin"`): `Cache-Control: private, no-store` (prevents admin-only inactive records from mixing into browser cache).
- On the frontend, `frontend/app/lib/browser-cache.client.ts` caches `/products` and `/products/:slug` route loader data in memory and `sessionStorage` keyed by `cacheVersion`, automatically purging when `cacheVersion` changes or when an admin mutates data across tabs (`ox-admin-cache-bust`).

| Endpoint | Route File |
| --- | --- |
| `GET /api/products` | `backend/src/modules/catalog/catalog.route.ts` |
| `GET /api/products/:id` | `backend/src/modules/catalog/catalog.route.ts` |
| `GET /api/bundles` | `backend/src/modules/catalog/catalog.route.ts` |
| `GET /api/bundles/:id` | `backend/src/modules/catalog/catalog.route.ts` |
| `GET /api/cities` | `backend/src/modules/cities/cities.route.ts` |
| `GET /api/cities/:id` | `backend/src/modules/cities/cities.route.ts` |
| `GET /api/reviews/products/:productId` | `backend/src/modules/reviews/reviews.route.ts` |
| `GET /api/reviews/bundles/:bundleId` | `backend/src/modules/reviews/reviews.route.ts` |

---

## 9. Intentionally Uncached / Private Routes

- **Private / Auth / Mutation API routes** (`/api/auth/*`, `/api/orders/*`, `/api/addresses/*`, `/api/reviews/me`, `/api/health`, and all `POST`/`PUT`/`DELETE` routes): `Cache-Control: private, no-store`.
- **Private SSR pages** (`/admin*`, `/account*`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/checkout`, `/order/*`, `/track*`, `/cart/*`) and responses with cookies/sessions (`frontend/workers/app.ts`): `Cache-Control: private, no-store` (+ `X-Robots-Tag: noindex, nofollow` on private prefixes and `404` responses).
- **Public SSR HTML documents** (`/`, `/products/:slug`, `/returns`, `/terms`, `/privacy` without session cookies): `Cache-Control: private, no-cache` so SSR HTML embeds up-to-date user/cart state and never leaks across users on Cloudflare CDN.

---

## 10. Why `304 Not Modified` Responses Occurred & How They Were Solved

1. **Cloudflare Workers Static Assets Default (`max-age=0, must-revalidate`)**: By default, Cloudflare's Asset Worker attaches `Cache-Control: public, max-age=0, must-revalidate` + `ETag` to every static file, forcing the browser to revalidate on every page load (`304 Not Modified`). Adding `frontend/public/_headers` with non-overlapping rules gives `/assets/*`, `/images/*`, `/hero.jpeg`, icons, and `/manifest.webmanifest` long-lived `Cache-Control`, `CDN-Cache-Control`, and `Cloudflare-CDN-Cache-Control` headers so browsers serve them directly from disk/memory cache (`200 OK (from memory/disk cache)`) and Cloudflare/`cloudflared` caches them at the edge.
2. **External R2 `circular-user-profile/{1..6}.jpeg` Photos**: Those 6 photos had no `Cache-Control` header on R2 (`ETag` + `Last-Modified` only), causing 6 `304` round-trips (~130 ms each) and transferring ~4 MB on cold load. Converting them to local WebP (`frontend/public/images/empty-orders/{1..6}.webp`, ~270 KB total) brings them under `/images/*` with `max-age=31536000, immutable`.
3. **Express Default Weak ETag**: Express enabled weak `ETag` generation by default, producing `304` responses on API calls. Setting `app.set("etag", false)` and explicit `Cache-Control` headers eliminates unexpected `304` responses on API endpoints.
4. **Vite Dev Server (`pnpm dev`) vs Production Preview (`pnpm preview`)**: In `pnpm dev`, Vite serves `public/` assets without `Cache-Control` (fixed by `staticCacheHeadersPlugin` in `frontend/vite.config.ts`) and serves individual unbundled `.tsx`/`.ts` source modules via HMR with `304` (normal Vite dev mode behavior). When built and served via `pnpm build` / `pnpm preview` or deployed to Cloudflare Workers, all `.tsx`/`.ts` modules are bundled into hashed `/assets/*.js` and `/assets/*.css` files cached for 1 year (`immutable`) with zero `304` responses.
