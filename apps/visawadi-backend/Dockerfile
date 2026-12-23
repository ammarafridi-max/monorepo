FROM node:22-slim AS base
RUN npm install -g pnpm@9.15.0

# Itinerary rendering is now pure Node (@react-pdf/renderer + @napi-rs/canvas) —
# NO headless browser. @napi-rs/canvas ships a self-contained prebuilt binary, so
# we only need ca-certificates and a base font set. (This removed Chromium/Puppeteer
# and the entire "Network.enable timed out" failure class.)
# tzdata: node:22-slim (debian bookworm-slim) ships NO /usr/share/zoneinfo. Node's
# bundled ICU covers Intl/node-cron timezone math, but tzdata makes TZ-based Date
# handling and any zoneinfo lookups correct too — needed for the 09:00 Asia/Dubai
# reminder cron to behave predictably.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates tzdata fontconfig fonts-liberation ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# ── Install dependencies (cached separately from source) ─────────────────────
FROM base AS deps
WORKDIR /repo

# Workspace manifests — copy these first for better layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./

# Every package the backend pulls in (direct + transitive workspace deps).
#
# THIS LIST IS LOAD-BEARING. pnpm links a package's peer dependencies only if its
# manifest is present at install time, so a workspace package missing from here
# builds fine and then dies at boot with ERR_MODULE_NOT_FOUND on mongoose. Add a
# line whenever the backend gains a workspace dependency.
COPY packages/domains/assistant/package.json         packages/domains/assistant/package.json
COPY packages/domains/auth/package.json            packages/domains/auth/package.json
COPY packages/domains/admin-users/package.json     packages/domains/admin-users/package.json
COPY packages/domains/blog/package.json            packages/domains/blog/package.json
COPY packages/integrations/brevo/package.json      packages/integrations/brevo/package.json
COPY packages/integrations/gmail/package.json      packages/integrations/gmail/package.json
COPY packages/integrations/cloudinary/package.json      packages/integrations/cloudinary/package.json
COPY packages/domains/currencies/package.json      packages/domains/currencies/package.json
COPY packages/domains/flights/package.json         packages/domains/flights/package.json
COPY packages/integrations/airlabs/package.json    packages/integrations/airlabs/package.json
COPY packages/integrations/serpapi/package.json    packages/integrations/serpapi/package.json
COPY packages/domains/locations/package.json       packages/domains/locations/package.json
COPY packages/domains/insurance/package.json       packages/domains/insurance/package.json
COPY packages/integrations/wis/package.json        packages/integrations/wis/package.json
COPY packages/integrations/meta-capi/package.json  packages/integrations/meta-capi/package.json
COPY packages/shared/notifications/package.json   packages/shared/notifications/package.json
COPY packages/domains/payments/package.json        packages/domains/payments/package.json
COPY packages/domains/itineraries/package.json     packages/domains/itineraries/package.json
COPY packages/domains/users/package.json           packages/domains/users/package.json
COPY packages/shared/utils/package.json           packages/shared/utils/package.json
COPY packages/domains/visa/package.json            packages/domains/visa/package.json
COPY packages/domains/visa-leads/package.json      packages/domains/visa-leads/package.json
COPY packages/domains/visa-applications/package.json  packages/domains/visa-applications/package.json
COPY packages/domains/visa-requirements/package.json  packages/domains/visa-requirements/package.json
COPY packages/integrations/openai-capi/package.json  packages/integrations/openai-capi/package.json
COPY packages/integrations/openai-ads/package.json   packages/integrations/openai-ads/package.json
COPY packages/domains/openai-ads/package.json        packages/domains/openai-ads/package.json
COPY packages/integrations/meta-ads/package.json    packages/integrations/meta-ads/package.json
COPY packages/domains/meta-ads/package.json         packages/domains/meta-ads/package.json
COPY packages/shared/backend-app/package.json   packages/shared/backend-app/package.json
COPY packages/shared/config/package.json        packages/shared/config/package.json
COPY packages/integrations/google-ads-conversions/package.json   packages/integrations/google-ads-conversions/package.json
COPY packages/integrations/whatsapp/package.json   packages/integrations/whatsapp/package.json
COPY apps/visawadi-backend/package.json       apps/visawadi-backend/package.json

RUN pnpm install --frozen-lockfile

# ── Runtime image ────────────────────────────────────────────────────────────
FROM deps AS runner
WORKDIR /repo

# Copy all source
COPY packages/ packages/
COPY apps/visawadi-backend/ apps/visawadi-backend/

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001
WORKDIR /repo/apps/visawadi-backend
CMD ["node", "src/server.js"]
