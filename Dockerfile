# OpportunityOS — Copyright 2026 panditbhavik15
# Licensed under the Apache License, Version 2.0

# Production image for OpportunityOS.
# Build: docker build -t opportunityos .
# Run:   docker compose --profile full up -d --build

FROM node:20-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# --- Dependencies and build ------------------------------------------------

FROM base AS builder
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# prisma generate needs no database. The build needs no DATABASE_URL.
RUN npx prisma generate && npm run build

# --- Runtime ---------------------------------------------------------------

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# The Prisma CLI and tsx stay in the image so the container can run
# migrations and the seed script.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/lib/prisma-adapter.ts ./lib/prisma-adapter.ts
COPY --from=builder /app/lib/generated ./lib/generated
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next

EXPOSE 3000

CMD ["sh", "scripts/docker-entrypoint.sh"]
