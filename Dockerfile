# syntax=docker/dockerfile:1

# ---- build: install, type check, build client, server entry and the bundled host
FROM node:24-slim AS build
WORKDIR /app
ENV PNPM_HOME=/pnpm CI=true
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store && \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# ---- sharp: the one runtime package (a native binary, so it can't be bundled).
# Installed for the runtime's libc (musl), at the version package.json pins.
FROM node:24-alpine AS sharp
WORKDIR /deps
COPY package.json /tmp/package.json
RUN npm install --omit=dev --no-audit --no-fund --no-save \
    "sharp@$(node -p "require('/tmp/package.json').dependencies.sharp")"

# ---- runtime: Node, the build output and sharp. Everything else is in dist/host/main.js.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/portfolio.db \
    MEDIA_DIR=/data/media
COPY --from=sharp /deps/node_modules ./node_modules
COPY --from=build /app/dist/client ./dist/client
COPY --from=build /app/dist/host ./dist/host
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/host/main.js"]
