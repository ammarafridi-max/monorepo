import { Router } from "express";
import { createStaffAlerts } from "@travel-suite/backend-app/staff-alerts";
import { createAuthRouter } from "@travel-suite/auth";
import { createAdminUsersRouter, createAdminBadgesRouter } from "@travel-suite/admin-users";
import {
  createAffiliatesRouter,
  registerAffiliateModels,
} from "@travel-suite/affiliates";
import { createAssistantRouter, assistantDatasets } from "@travel-suite/assistant";
import { createBlogRouter, createBlogTagRouter } from "@travel-suite/blog";
import { createCurrenciesRouter } from "@travel-suite/currencies";
import {
  createFlightRouter,
  createAirportsRouter,
  createAirlineSellabilityGate,
} from "@travel-suite/flights";
import { createAirLabsClient } from "@travel-suite/airlabs";
import { createSerpApiClient } from "@travel-suite/serpapi";
import { createTicketsRouter } from "@travel-suite/tickets";
import { createHotelBookingsRouter } from "@travel-suite/hotel-bookings";
import { createConversationsRouter } from "@travel-suite/conversations";
import { createWhatsAppClient } from "@travel-suite/whatsapp";
import { createBrandStorage } from "@travel-suite/backend-app/storage";
import { createBrandNotifications } from "@travel-suite/backend-app/notifications";
import { createPaymentLinkSuccessHandler } from "@travel-suite/backend-app/payment-link";
import {
  createGoogleAdsConversions,
  createMetaCapi,
  createOpenAICapi,
  createTicketConversionCounter,
  createGa4Measurement,
} from "@travel-suite/backend-app/tracking";
import {
  createStripeClient,
  createStripeWebhookHandler,
  createPaymentService,
  createPaymentsController,
  createPaymentsAdminRouter,
  PaymentLinkSchema,
  StripeProductSchema,
} from "@travel-suite/payments";
import { createPayPalClient } from "@travel-suite/paypal";
import { db, identityDb } from "../utils/db.js";
import { createBrevoClient } from "@travel-suite/brevo";
import { createMetaCapiClient } from "@travel-suite/meta-capi";
import { createGa4MeasurementClient } from "@travel-suite/ga4-measurement";
import { createGoogleAdsConversionsClient } from "@travel-suite/google-ads-conversions";
import { createOpenAICapiClient } from "@travel-suite/openai-capi";
import { createOpenAIAdsClient } from "@travel-suite/openai-ads";
import { createOpenAIAdsRouter } from "@travel-suite/openai-ads-admin";
import { sendEmail } from "../utils/email.js";
import config from "../utils/config.js";
import { createOnwardFulfillmentRouter } from "./fulfillment.js";
import { logger } from "@travel-suite/utils";
import { createFulfillmentAdminRouter } from "./fulfillment-admin.js";

const { Affiliate: AffiliateModel } = registerAffiliateModels({ db });

const router = Router();

const ga4 = createGa4Measurement({
  create: createGa4MeasurementClient,
  config: config.ga4,
  logger,
});

const onwardFulfillmentToken = process.env.ONWARD365_FULFILLMENT_TOKEN;
if (onwardFulfillmentToken) {
  router.use("/internal/fulfillment/onward365", createOnwardFulfillmentRouter({
    db,
    token: onwardFulfillmentToken,
    environment: config.nodeEnv === "production" ? "production" : "development",
  }));
}

const storage = createBrandStorage({ config });

const googleAds = createGoogleAdsConversions({
  create: createGoogleAdsConversionsClient,
  config: config.googleAds,
  logger,
});
const ticketsConversions = googleAds.forAction(config.googleAds.tickets);

const brevo = createBrevoClient({ apiKey: config.brevoApiKey, logger });


const {
  router: authRouter,
  middleware: auth,
  access,
  AdminUser,
} = createAuthRouter({
  db,
  identityDb,
  organization: config.brand.key,
  staffTokens: config.staffTokens,
  jwtSecret: config.jwtSecret,
  jwtExpiresIn: config.jwtExpiresIn,
  cookieExpiresInDays: config.jwtCookieExpiresInDays,
  nodeEnv: config.nodeEnv,
  sendEmail,
  brandName: config.brand.name,
  loginUrl: `${config.frontendUrl}/admin/login`,
  logger,
});

router.use("/auth", authRouter);

export const staffAlerts = createStaffAlerts({
  db, identityDb, organization: config.brand.key, title: config.brand.name,
  image: `https://www.${config.brand.domain}/logo-icon.png`,
  getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user), logger,
});

router.use("/admin/fulfillment", createFulfillmentAdminRouter({
  db,
  auth,
  enabled: Boolean(onwardFulfillmentToken),
  token: process.env.ONWARD365_FULFILLMENT_READ_TOKEN,
  sendToken: process.env.ONWARD365_FULFILLMENT_SEND_TOKEN,
  sourceUrl: process.env.ONWARD365_BACKEND_URL,
  environment: config.nodeEnv === "production" ? "production" : "development",
  agentIds: new Set((process.env.ONWARD365_FULFILLMENT_AGENT_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean)),
}));

router.use("/admin-users", createAdminUsersRouter({
  AdminUser,
  auth,
  ...(identityDb !== db && { access, organizations: config.staffOrganizations }),
}));

const imageStorage = storage("blog");
router.use("/blogs", createBlogRouter({ db, auth, imageStorage, anthropicApiKey: config.anthropicApiKey }));
router.use("/blog-tags", createBlogTagRouter({ db, auth }));

const currencyInUseReason = async (code) => {
  const [paidOrders, priceBooks] = await Promise.all([
    TicketModel.countDocuments({ "amountPaid.currency": code }),
    db.collection("dummy-ticket-prices").countDocuments({ currency: code }),
  ]);
  if (paidOrders > 0) {
    return `${code} cannot be removed: ${paidOrders} paid order${paidOrders === 1 ? " was" : "s were"} charged in it and would drop out of revenue totals.`;
  }
  if (priceBooks > 0) {
    return `${code} cannot be removed while it still has a dummy ticket price book. Delete the price book first.`;
  }
  return null;
};

router.use(
  "/currencies",
  createCurrenciesRouter({ db, auth, isCurrencyInUse: currencyInUseReason }),
);

const airlabs = createAirLabsClient({ apiKey: config.airlabs.apiKey });
const serpapi = createSerpApiClient({ apiKey: config.serpapi.apiKey });
const airlineLogoStorage = storage("airlines");
router.use("/flights", createFlightRouter({ db, airlabs, serpapi, auth, logoStorage: airlineLogoStorage }));
router.use("/airports", createAirportsRouter({ airlabs }));

const notifications = createBrandNotifications({ config, sendEmail });

notifications.sendTicketPaymentToAdmin = async () => {};

const stripe = createStripeClient({ secretKey: config.stripe.secretKey });

let paypal = null;
if (config.paypal.clientId && config.paypal.clientSecret) {
  paypal = createPayPalClient({
    clientId: config.paypal.clientId,
    clientSecret: config.paypal.clientSecret,
    mode: config.paypal.mode,
  });
  logger.info(`[paypal] Client initialised (mode: ${config.paypal.mode})`);
} else {
  logger.warn("[paypal] Credentials not configured — PayPal checkout disabled");
}

const metaCapi = createMetaCapi({
  create: createMetaCapiClient,
  config: config.meta,
  logger,
});

const openaiCapi = createOpenAICapi({
  create: createOpenAICapiClient,
  pixelId: config.openai.pixelId,
  apiKey: config.openai.capiApiKey,
  logger,
});

const reservationStorage = storage("dummy-tickets");
const {
  router: ticketsRouter,
  pricingRouter,
  handleStripeSuccess,
  TicketModel,
} = createTicketsRouter({
  ga4,
  db,
  airlineRules: createAirlineSellabilityGate({ db }),
  auth,
  stripe,
  paypal,
  notifications,
  frontendUrl: config.frontendUrl,
  AffiliateModel,
  brevo,
  reviewListId: config.brevoTicketListId,
  reservationStorage,
  sendEmail,
  metaCapi,
  openaiCapi,
  googleAds: ticketsConversions,
  staffAlerts,
  audienceRecipient: config.audienceExportEmail,
  brandName: config.brand.name,
});
router.use("/tickets", ticketsRouter);
router.use("/pricing", pricingRouter);

router.use(
  "/admin-badges",
  createAdminBadgesRouter({
    auth,
    counters: {
      pendingDummyTickets: () =>
        TicketModel.countDocuments({ paymentStatus: "PAID", orderStatus: "PENDING" }),
      pendingHotelBookings: () =>
        db.models["hotel-booking"]?.countDocuments({ paymentStatus: "PAID", orderStatus: "PENDING" }) ?? 0,
      unreadChats: () =>
        db.models.conversation
          ? db.models.conversation.countDocuments({ status: "OPEN", unreadCount: { $gt: 0 } })
          : 0,
    },
  }),
);

const CurrencyModel = db.models.currency ?? null;
const {
  router: hotelBookingsRouter,
  pricingRouter: hotelPricingRouter,
  handleStripeSuccess: handleHotelStripeSuccess,
} = createHotelBookingsRouter({
  ga4,
  db,
  auth,
  stripe,
  hotelSearch: (params) => serpapi.searchHotels(params),
  citySuggest: async (search) =>
    (await airlabs.suggestCities(search))
      .filter((c) => c?.city_code)
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .map((c) => ({ name: c.name, countryCode: c.country_code, cityCode: c.city_code })),
  notifications,
  frontendUrl: config.frontendUrl,
  AffiliateModel,
  CurrencyModel,
  reservationStorage,
  sendEmail,
  staffAlerts,
});
router.use("/hotel-bookings", hotelBookingsRouter);
router.use("/hotel-booking-pricing", hotelPricingRouter);

router.use(
  "/affiliates",
  createAffiliatesRouter({
    db,
    auth,
    TicketModel,
    notifications,
    trackingBaseUrl: config.frontendUrl,
  }),
);

const { router: openaiAdsRouter, service: openaiAdsService } = createOpenAIAdsRouter({
  adsClient: createOpenAIAdsClient({ apiKey: config.openai.adsApiKey, logger }),
  auth,
  maxDailyBudget: config.openai.adsMaxDailyBudget,
  logger,
  countOwnConversions: createTicketConversionCounter(TicketModel),
});
router.use("/openai-ads", openaiAdsRouter);

const paymentService = createPaymentService({
  stripe,
  db,
  PaymentLinkSchema,
  StripeProductSchema,
});
const paymentsController = createPaymentsController({
  service: paymentService,
});
router.use(
  "/payments",
  createPaymentsAdminRouter({ controller: paymentsController, auth }),
);

const handlePaymentLinkSuccess = createPaymentLinkSuccessHandler({
  paymentService,
  notifications,
  logger,
});

const whatsappConfigured = Boolean(
  config.whatsapp.appSecret && config.whatsapp.webhookVerifyToken,
);

let whatsappWebhook = null;

if (whatsappConfigured) {
  const whatsapp = createWhatsAppClient({
    accessToken: config.whatsapp.accessToken,
    phoneNumberId: config.whatsapp.phoneNumberId,
    logger,
  });
  const { router: conversationsRouter, webhook } = createConversationsRouter({
    db,
    auth,
    whatsapp,
    AdminUser,
    appSecret: config.whatsapp.appSecret,
    verifyToken: config.whatsapp.webhookVerifyToken,
  });
  router.use("/conversations", conversationsRouter);
  whatsappWebhook = webhook;
} else {
  logger.warn("[whatsapp] Credentials not configured — chat inbox disabled");
}

if (config.anthropicApiKey) {
  const { router: assistantRouter } = createAssistantRouter({
    db,
    auth,
    anthropicApiKey: config.anthropicApiKey,
    stripe,
    ads: config.openai.adsApiKey ? openaiAdsService : null,
    brand: { name: config.brand.name },
    logger,
    datasets: [
      assistantDatasets.dummyTickets(TicketModel),
      assistantDatasets.hotelBookings(db.models["hotel-booking"]),
      assistantDatasets.affiliates(AffiliateModel),
      assistantDatasets.affiliatePayouts(db.models['affiliate-payout']),
      assistantDatasets.blogPosts(db.models.blog),
    ],
  });
  router.use("/assistant", assistantRouter);
} else {
  logger.warn("[assistant] ANTHROPIC_API_KEY not configured — admin assistant disabled");
}

// Mounted in app.js above express.json: the signature check needs the raw body.
export const whatsappWebhookHandlers = whatsappWebhook;

export const stripeWebhookHandler = createStripeWebhookHandler({
  stripe,
  webhookSecret: config.stripe.webhookSecret,
  db,
  handlers: {
    ticket: handleStripeSuccess,
    "payment-link": handlePaymentLinkSuccess,
    "hotel-booking": handleHotelStripeSuccess,
  },
});

export default router;
