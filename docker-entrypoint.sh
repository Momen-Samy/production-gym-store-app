#!/bin/sh
set -e

echo "[Entrypoint] Running database migrations..."
node backend/dist/db/migrate.js

echo "[Entrypoint] Ensuring the admin account exists..."
node backend/dist/db/bootstrap-admin.js

echo "[Entrypoint] Ensuring Egypt cities exist..."
node backend/dist/db/bootstrap-cities.js

echo "[Entrypoint] Starting the store..."
cd frontend
exec node server.mjs
