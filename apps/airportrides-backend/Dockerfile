FROM node:22-alpine AS base
RUN npm install -g pnpm@9.15.0

# ── Install dependencies ──────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /repo

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./

COPY packages/domains/assistant/package.json         packages/domains/assistant/package.json
COPY packages/domains/auth/package.json            packages/domains/auth/package.json
COPY packages/domains/admin-users/package.json     packages/domains/admin-users/package.json
COPY packages/domains/blog/package.json            packages/domains/blog/package.json
COPY packages/domains/transfer-bookings/package.json packages/domains/transfer-bookings/package.json
COPY packages/domains/currencies/package.json      packages/domains/currencies/package.json
COPY packages/domains/flights/package.json         packages/domains/flights/package.json
COPY packages/domains/locations/package.json       packages/domains/locations/package.json
COPY packages/domains/payments/package.json        packages/domains/payments/package.json
COPY packages/domains/tickets/package.json         packages/domains/tickets/package.json
COPY packages/domains/users/package.json           packages/domains/users/package.json
COPY packages/integrations/airlabs/package.json   packages/integrations/airlabs/package.json
COPY packages/integrations/brevo/package.json      packages/integrations/brevo/package.json
COPY packages/integrations/gmail/package.json      packages/integrations/gmail/package.json
COPY packages/integrations/cloudinary/package.json packages/integrations/cloudinary/package.json
COPY packages/shared/notifications/package.json   packages/shared/notifications/package.json
COPY packages/shared/utils/package.json           packages/shared/utils/package.json
COPY packages/shared/backend-app/package.json   packages/shared/backend-app/package.json
COPY packages/shared/config/package.json        packages/shared/config/package.json
COPY apps/airportrides-backend/package.json       apps/airportrides-backend/package.json

RUN pnpm install --frozen-lockfile

# ── Runtime image ────────────────────────────────────────────────────────────
FROM deps AS runner
WORKDIR /repo

COPY packages/ packages/
COPY apps/airportrides-backend/ apps/airportrides-backend/

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001
WORKDIR /repo/apps/airportrides-backend
CMD ["node", "src/server.js"]
