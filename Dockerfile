# syntax=docker/dockerfile:1

# One image runs the whole store: Express serves /api and the React Router site.
FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN corepack install

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY backend backend
COPY frontend frontend
RUN pnpm build

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod
COPY --from=build /app/backend/dist backend/dist
COPY backend/src/db/migrations backend/dist/db/migrations
COPY backend/src/common/template/assets backend/dist/common/template/assets
COPY backend/data backend/data
COPY --from=build /app/frontend/build frontend/build
COPY frontend/server.mjs frontend/
COPY docker-entrypoint.sh ./
RUN chown -R node:node /app
USER node
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
