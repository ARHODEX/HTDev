FROM public.ecr.aws/docker/library/node:20-bookworm-slim AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.33.4 --activate
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/database/package.json packages/database/
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile --filter @zharfa/worker...

FROM base AS builder
COPY --from=deps /app /app
COPY packages/config packages/config
COPY packages/database packages/database
COPY apps/worker apps/worker
WORKDIR /app
RUN pnpm --filter @zharfa/database exec prisma generate
RUN pnpm --filter @zharfa/database build
RUN pnpm --filter @zharfa/worker build

FROM base AS runtime-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/database/package.json packages/database/
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile --prod --filter @zharfa/worker...
RUN --mount=type=bind,from=builder,source=/app/node_modules,target=/generated,ro \
    set -eu; client="$(readlink -f packages/database/node_modules/@prisma/client)"; \
    target="$(dirname "$(dirname "$client")")/.prisma"; \
    src="$(find /generated -type d -path '*/node_modules/.prisma/client' -print -quit)"; \
    test -f "$src/default.js"; mkdir -p "$target"; cp -a "$src" "$target/client"
COPY --from=builder /app/packages/database/dist ./packages/database/dist
COPY --from=builder /app/packages/config ./packages/config

FROM public.ecr.aws/docker/library/node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
# FFmpeg/ffprobe required for DX VOD HLS AES-128 packaging
RUN apt-get update && apt-get install -y --no-install-recommends \
      openssl ca-certificates ffmpeg \
  && rm -rf /var/lib/apt/lists/* \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 zharfa
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=runtime-deps /app/packages ./packages
COPY --from=builder /app/apps/worker/package.json ./apps/worker/
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist
COPY --from=runtime-deps /app/apps/worker/node_modules ./apps/worker/node_modules
USER zharfa
WORKDIR /app/apps/worker
EXPOSE 4001
CMD ["node", "dist/main.js"]
