# syntax=docker/dockerfile:1.20.0

FROM node:24.22.1-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
COPY --parents engine/*/package.json ./
COPY --parents games/*/*/package.json ./
COPY --parents tools/*/package.json ./
COPY docs/package.json ./docs/
RUN npm ci -w @farm/server --include-workspace-root

FROM deps AS build
COPY tsconfig.base.json ./
COPY engine ./engine
COPY games ./games
RUN npm run build -w @farm/server

FROM node:24.22.1-alpine AS prod
LABEL org.opencontainers.image.title="Farm Valley sim server"
WORKDIR /app
COPY --from=build /app/games/farm/server/dist ./games/farm/server/dist
COPY engine/wasm-modules/dist ./engine/wasm-modules/dist
RUN test -f engine/wasm-modules/dist/pathfinding.wasm \
  || (echo "FATAL: engine/wasm-modules/dist/pathfinding.wasm is missing from the build context." \
      && echo "       Check .dockerignore — its '**/dist' rule matches this tracked directory." \
      && exit 1)
ENV NODE_ENV=production \
    PORT=8787
EXPOSE 8787
CMD ["node", "games/farm/server/dist/index.mjs"]
