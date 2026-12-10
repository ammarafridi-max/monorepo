import {
  createBackendConfig,
  googleAdsConfig,
  metaConfig,
  openaiConfig,
  parseBool,
  parseNumber,
} from "@travel-suite/backend-app/config";

export default createBackendConfig({
  brandKey: "visawadi",
  port: 4000,
  corsOrigins: ({ domain }) => [
    "http://localhost:3000",
    `https://${domain}`,
    `https://www.${domain}`,
  ],
  overrides: ({ brand, port }) => ({
    siteUrl: process.env.SITE_URL ?? `https://www.${brand.domain}`,

    backendUrl: process.env.BACKEND_URL ?? `http://localhost:${port}`,

    openai: openaiConfig({
      whatsappCapiApiKey: process.env.OPENAI_WHATSAPP_CAPI_API_KEY,
    }),
    meta: metaConfig(),
    googleAds: googleAdsConfig({ lead: "LEAD" }),

    userJwtSecret: process.env.USER_JWT_SECRET ?? process.env.JWT_SECRET,
    userJwtExpiresIn: process.env.USER_JWT_EXPIRES_IN ?? "30d",
    userCookieExpiresInDays: parseNumber(process.env.USER_COOKIE_EXPIRES_IN, 30),

    staffInbox: {
      enabled: parseBool(process.env.STAFF_INBOX_ENABLED),
      wabaId: process.env.STAFF_INBOX_WABA_ID,
      phoneNumberId: process.env.STAFF_INBOX_PHONE_NUMBER_ID,
      accessToken: process.env.STAFF_INBOX_WHATSAPP_ACCESS_TOKEN,
      appSecret: process.env.STAFF_INBOX_WHATSAPP_APP_SECRET,
      verifyToken: process.env.STAFF_INBOX_WHATSAPP_VERIFY_TOKEN,
      expoAccessToken: process.env.STAFF_INBOX_EXPO_ACCESS_TOKEN,
      sessionDays: parseNumber(process.env.STAFF_INBOX_SESSION_DAYS, 7),
    },

    enableReminderCron: parseBool(process.env.ENABLE_REMINDER_CRON),
  }),
});
