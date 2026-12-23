FROM node:22-alpine AS base
RUN npm install -g pnpm@9.15.0

# ── Install dependencies ──────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /repo

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./

COPY packages/shared/utils/package.json                  packages/shared/utils/package.json
COPY packages/domains/assistant/package.json         packages/domains/assistant/package.json
COPY packages/domains/auth/package.json                  packages/domains/auth/package.json
COPY packages/domains/admin-users/package.json           packages/domains/admin-users/package.json
COPY packages/domains/blog/package.json                  packages/domains/blog/package.json
COPY packages/integrations/brevo/package.json      packages/integrations/brevo/package.json
COPY packages/integrations/gmail/package.json      packages/integrations/gmail/package.json
COPY packages/shared/notifications/package.json          packages/shared/notifications/package.json
COPY packages/integrations/cloudinary/package.json       packages/integrations/cloudinary/package.json
COPY packages/domains/currencies/package.json            packages/domains/currencies/package.json
COPY packages/domains/locations/package.json             packages/domains/locations/package.json
COPY packages/domains/payments/package.json              packages/domains/payments/package.json
COPY packages/domains/vehicles/package.json              packages/domains/vehicles/package.json
COPY packages/domains/zones/package.json                 packages/domains/zones/package.json
COPY packages/domains/pricing-rules/package.json         packages/domains/pricing-rules/package.json
COPY packages/domains/availability-rules/package.json    packages/domains/availability-rules/package.json
COPY packages/domains/limo-bookings/package.json         packages/domains/limo-bookings/package.json
COPY packages/integrations/meta-capi/package.json        packages/integrations/meta-capi/package.json
COPY packages/shared/backend-app/package.json   packages/shared/backend-app/package.json
COPY packages/shared/config/package.json        packages/shared/config/package.json
COPY packages/integrations/google-ads/package.json    packages/integrations/google-ads/package.json
COPY packages/domains/google-ads/package.json         packages/domains/google-ads/package.json
COPY packages/integrations/meta-ads/package.json      packages/integrations/meta-ads/package.json
COPY packages/domains/meta-ads/package.json           packages/domains/meta-ads/package.json
COPY packages/integrations/openai-ads/package.json    packages/integrations/openai-ads/package.json
COPY packages/domains/openai-ads/package.json         packages/domains/openai-ads/package.json
COPY packages/integrations/google-ads-conversions/package.json   packages/integrations/google-ads-conversions/package.json
COPY apps/emirateslimo-backend/package.json              apps/emirateslimo-backend/package.json

RUN pnpm install --frozen-lockfile

# ── Runtime image ────────────────────────────────────────────────────────────
FROM deps AS runner
WORKDIR /repo

COPY packages/ packages/
COPY apps/emirateslimo-backend/ apps/emirateslimo-backend/

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001
WORKDIR /repo/apps/emirateslimo-backend
CMD ["node", "src/server.js"]
