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
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @zharfa/api...

FROM base AS builder
COPY --from=deps /app /app
COPY packages/config packages/config
COPY packages/database packages/database
COPY apps/api apps/api
WORKDIR /app
RUN pnpm --filter @zharfa/database exec prisma generate
RUN pnpm --filter @zharfa/database build
RUN pnpm --filter @zharfa/api build

FROM base AS runtime-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/database/package.json packages/database/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --prod --filter @zharfa/api...
RUN --mount=type=bind,from=builder,source=/app,target=/generated,ro \
    set -eu; \
    src_client="$(cd /generated/packages/database && node -p "require.resolve('@prisma/client/package.json')")"; \
    dst_client="$(cd /app/packages/database && node -p "require.resolve('@prisma/client/package.json')")"; \
    src="$(dirname "$(dirname "$(dirname "$src_client")")")/.prisma/client"; \
    dst="$(dirname "$(dirname "$(dirname "$dst_client")")")/.prisma/client"; \
    echo "PRISMA_SOURCE=$src"; \
    echo "PRISMA_DESTINATION=$dst"; \
    test -f "$src/schema.prisma"; \
    test -f "$src/index.js"; \
    rm -rf "$dst"; \
    mkdir -p "$dst"; \
    cp -a "$src/." "$dst/"; \
    cd /app/packages/database; \
    node -e "const { PrismaClient } = require('@prisma/client'); new PrismaClient(); console.log('PRISMA_RUNTIME_CLIENT_OK')"
COPY --from=builder /app/packages/database/dist ./packages/database/dist
COPY --from=builder /app/packages/config ./packages/config

FROM public.ecr.aws/docker/library/node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 zharfa
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=runtime-deps /app/packages ./packages
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=runtime-deps /app/apps/api/node_modules ./apps/api/node_modules
# Keep runtime code root-owned and readable by the unprivileged user.
RUN chmod -R a+rX /app/packages/config /app/packages/database/dist \
    && chmod a+r /app/packages/database/package.json \
        /app/package.json /app/apps/api/package.json

USER zharfa
WORKDIR /app/apps/api
RUN node -e "require('@zharfa/database'); require('@zharfa/config/assert-production-env'); console.log('NON_ROOT_RUNTIME_IMPORTS_OK')"
EXPOSE 4000
CMD ["node", "dist/main.js"]
