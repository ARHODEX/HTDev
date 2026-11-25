FROM public.ecr.aws/docker/library/node:20-bookworm-slim AS base
WORKDIR /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN corepack enable && corepack prepare pnpm@10.33.4 --activate

FROM base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/admin/package.json apps/admin/

RUN pnpm install --frozen-lockfile --filter @zharfa/admin...

FROM base AS builder

COPY --from=deps /app /app
COPY packages packages
COPY apps/admin apps/admin
COPY apps/web/public/artwork/courses apps/web/public/artwork/courses

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

ARG NEXT_PUBLIC_SITE_URL=https://dxcode.ir
ARG NEXT_PUBLIC_API_URL=https://api.dxcode.ir

ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN test -d apps/admin/public/artwork/courses
RUN pnpm --filter @zharfa/admin build

FROM public.ecr.aws/docker/library/node:20-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/admin/public ./apps/admin/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public/artwork/courses ./apps/web/public/artwork/courses

RUN test -d apps/admin/public/artwork/courses

USER nextjs

EXPOSE 3000

CMD ["node", "apps/admin/server.js"]
