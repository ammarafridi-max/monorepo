import { Router } from "express";
import { createAssistantRouter, assistantDatasets } from "@travel-suite/assistant";
import { createAuthRouter } from "@travel-suite/auth";
import { createAdminUsersRouter, createAdminBadgesRouter } from "@travel-suite/admin-users";
import { createBlogRouter, createBlogTagRouter } from "@travel-suite/blog";
import { createVisaRouter } from "@travel-suite/visa";
import { createVisaLeadRouter } from "@travel-suite/visa-leads";
import { createMetaCapiClient } from "@travel-suite/meta-capi";
import { createGoogleAdsConversionsClient } from "@travel-suite/google-ads-conversions";
import { createOpenAICapiClient } from "@travel-suite/openai-capi";
import { createOpenAIAdsClient } from "@travel-suite/openai-ads";
import { createOpenAIAdsRouter } from "@travel-suite/openai-ads-admin";
import { createMetaAdsClient } from "@travel-suite/meta-ads";
import { createMetaAdsRouter } from "@travel-suite/meta-ads-admin";
import { createOpenAIEventsRouter } from "./openaiEvents.js";
import { createVisaRequirementsRouter } from "@travel-suite/visa-requirements";
import { createUsersRouter } from "@travel-suite/users";
import { createVisaApplicationsRouter } from "@travel-suite/visa-applications";
import { createBrandStorage } from "@travel-suite/backend-app/storage";
import { createBrandNotifications } from "@travel-suite/backend-app/notifications";
import { createPaymentLinkSuccessHandler } from "@travel-suite/backend-app/payment-link";
import {
  createGoogleAdsConversions,
  createMetaCapi,
  createOpenAICapi,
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
import { logger } from "@travel-suite/utils";
import { db, identityDb } from "../utils/db.js";
import { sendEmail } from "../utils/email.js";
import config from "../utils/config.js";
import { createStaffAlerts } from "@travel-suite/backend-app/staff-alerts";
import { createStaffInbox } from "../inbox/index.js";
import { createInboxRouter } from "../inbox/router.js";
import { createInboxOrganizations } from "../inbox/organizations.js";
import { createRecordsRouter } from "../inbox/records.js";
import { createStaffMail } from "@travel-suite/backend-app/staff-mail";

const router = Router();

const storage = createBrandStorage({ config });

const googleAds = createGoogleAdsConversions({
  create: createGoogleAdsConversionsClient,
  config: config.googleAds,
  logger,
});
const leadConversions = googleAds.forAction(config.googleAds.lead);


export const staffAlerts = createStaffAlerts({
  db, identityDb, organization: config.brand.key, title: config.brand.name,
  image: `https://www.${config.brand.domain}/apple-touch-icon-2026.png`,
  getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user), logger,
});

export const staffInbox = createStaffInbox({
  db, config: config.staffInbox, getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user),
  organizationsOf: (user) => inboxOrganizationsOf(user), logger, storage: storage("whatsapp-inbox"), alerts: staffAlerts,
});

const findVisaLeadContact = async (email) => {
  const lead = await db.model("visa-lead").findOne({ email }).sort({ createdAt: -1 }).select("firstName lastName visaCountryName").lean();
  return lead
    ? { id: String(lead._id), name: [lead.firstName, lead.lastName].filter(Boolean).join(" "), country: lead.visaCountryName ?? null }
    : null;
};

export const staffMail = staffInbox ? createStaffMail({
  db, config: config.staffMail, alerts: staffAlerts, logger, fromName: "VisaWadi", findContact: findVisaLeadContact,
}) : null;

const { router: authRouter, mobileRouter, middleware: auth, access, AdminUser } = createAuthRouter({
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
  issueMobileSession: staffInbox?.sessions.issue,
  logger,
});

const inboxOrganizationsOf = createInboxOrganizations({
  access, current: config.brand.key, names: config.organizationNames,
});

router.use("/auth", authRouter);

router.use("/admin-badges", createAdminBadgesRouter({
  auth,
  counters: staffInbox ? {
    unreadChats: async () => (await staffInbox.service.pendingChats()) + (staffMail ? await staffMail.pendingThreads() : 0),
  } : {},
}));

router.use("/admin-users", createAdminUsersRouter({
  AdminUser,
  auth,
  ...(identityDb !== db && { access, organizations: config.staffOrganizations }),
}));

const imageStorage = storage("blog");
router.use("/blogs", createBlogRouter({ db, auth, imageStorage, anthropicApiKey: config.anthropicApiKey }));
router.use("/blog-tags", createBlogTagRouter({ db, auth }));

const visaImageStorage = storage("visa");
router.use("/visas", createVisaRouter({ db, auth, imageStorage: visaImageStorage }));

const notifications = createBrandNotifications({
  config,
  sendEmail,
  website: config.siteUrl,
  extras: { whatsappUrl: "https://wa.me/971569964924" },
  theme: { primaryColor: "#254b8e", accentColor: "#F26B4E", linkColor: "#2b5cb0" },
});

const metaCapi = createMetaCapi({
  create: createMetaCapiClient,
  config: config.meta,
  logger,
  eventKind: "lead",
});

const openaiCapi = createOpenAICapi({
  create: createOpenAICapiClient,
  pixelId: config.openai.pixelId,
  apiKey: config.openai.capiApiKey,
  logger,
  message: "[openai-capi] Pixel ID or API key not configured — server-side lead events disabled",
});

const openaiWhatsappCapi = createOpenAICapi({
  create: createOpenAICapiClient,
  pixelId: config.openai.pixelId,
  apiKey: config.openai.whatsappCapiApiKey,
  logger,
  message: "[openai-capi] WhatsApp conversion key not configured — click-to-chat events disabled",
});

const visaLeads = createVisaLeadRouter({
  db, auth, notifications, metaCapi, openaiCapi, googleAds: leadConversions, frontendUrl: config.frontendUrl, staffAlerts,
});
router.use("/visa-leads", visaLeads.router);

router.use(
  "/openai-events",
  createOpenAIEventsRouter({ capi: openaiWhatsappCapi, frontendUrl: config.frontendUrl, logger }),
);

const { router: openaiAdsRouter } = createOpenAIAdsRouter({
  adsClient: createOpenAIAdsClient({ apiKey: config.openai.adsApiKey, logger }),
  auth,
  maxDailyBudget: config.openai.adsMaxDailyBudget,
  logger,
  countOwnConversions: async ({ from, to }) => {
    const VisaLead = db.models["visa-lead"];
    if (!VisaLead) return { orders: 0, revenue: [] };
    const leads = await VisaLead.countDocuments({
      createdAt: { $gte: from, $lt: to },
      $or: [
        { "attribution.last.channel": "chatgpt_ads" },
        { "attribution.last.oppref": { $nin: [null, ""] } },
      ],
    });
    return { orders: leads, revenue: [] };
  },
});
router.use("/openai-ads", openaiAdsRouter);

const { router: metaAdsRouter } = createMetaAdsRouter({
  adsClient: createMetaAdsClient({
    accessToken: config.meta.adsToken,
    adAccountId: config.meta.adAccountId,
    logger,
  }),
  auth,
  pixelId: config.meta.pixelId,
  pageId: config.meta.pageId,
  maxDailyBudget: config.meta.adsMaxDailyBudget,
  countryOptions: ["United Arab Emirates", "Saudi Arabia", "Qatar", "Oman", "Kuwait", "Bahrain"],
  logger,
  listOwnSales: async ({ from, to }) => {
    const VisaLead = db.models["visa-lead"];
    if (!VisaLead) return [];
    const leads = await VisaLead.find(
      {
        status: "converted",
        createdAt: { $gte: from, $lt: to },
        "attribution.last.channel": "meta_ads",
      },
      { createdAt: 1, "attribution.last.campaign": 1, "attribution.last.content": 1 },
    ).lean();
    return leads.map((lead) => ({
      createdAt: lead.createdAt,
      campaign: lead.attribution?.last?.campaign,
      content: lead.attribution?.last?.content,
    }));
  },
});
router.use("/meta-ads", metaAdsRouter);

const { router: visaRequirementsRouter } = createVisaRequirementsRouter({
  db,
  auth,
  servicedSlugs: [
    "schengen", "united-kingdom", "usa", "canada", "saudi-arabia",
    "greece-visa",
    "france-visa", "germany-visa", "italy-visa", "spain-visa",
  ],
  logger,
});
router.use("/visa-requirements", visaRequirementsRouter);

const stripe = createStripeClient({ secretKey: config.stripe.secretKey });

const paymentService = createPaymentService({ stripe, db, PaymentLinkSchema, StripeProductSchema });
const paymentsController = createPaymentsController({ service: paymentService });
router.use("/payments", createPaymentsAdminRouter({ controller: paymentsController, auth }));

const handlePaymentLinkSuccess = createPaymentLinkSuccessHandler({
  paymentService,
  notifications,
  logger,
});

export const stripeWebhookHandler = createStripeWebhookHandler({
  stripe,
  webhookSecret: config.stripe.webhookSecret,
  db,
  handlers: {
    "payment-link": handlePaymentLinkSuccess,
  },
});

const { router: usersRouter, middleware: userAuth, User } = createUsersRouter({
  db,
  jwtSecret: config.userJwtSecret,
  jwtExpiresIn: config.userJwtExpiresIn,
  cookieExpiresInDays: config.userCookieExpiresInDays,
  nodeEnv: config.nodeEnv,
  notifications,
  appBaseUrl: config.frontendUrl,
  apiBaseUrl: config.backendUrl,
});

router.use("/users", usersRouter);

const visaApplicationStorage = storage("visa-applications");

const { router: visaApplicationsRouter, service: visaApplications, runReminderSweep } = createVisaApplicationsRouter({
  db,
  auth,          
  userAuth,      
  User,
  storage: visaApplicationStorage,
  notifications,
  apiUrl: config.backendUrl,
  frontendUrl: config.frontendUrl,
  logger,
});
router.use("/visa-applications", visaApplicationsRouter);

if (staffInbox) {
  const records = createRecordsRouter({
    leads: visaLeads.service,
    applications: visaApplications,
    models: { VisaLead: db.model("visa-lead"), Contact: staffInbox.models.Contact, Conversation: staffInbox.models.Conversation },
    scope: staffInbox.scope,
  });
  router.use("/staff-inbox", createInboxRouter({ ...staffInbox, mobileRouter, records, exchange: auth.protect, mail: staffMail?.router }));
}

if (config.anthropicApiKey) {
  const { router: assistantRouter } = createAssistantRouter({
    db,
    auth,
    anthropicApiKey: config.anthropicApiKey,
    stripe,
    brand: { name: config.brand.name },
    logger,
    datasets: [
      assistantDatasets.visaLeads(db.models["visa-lead"]),
      assistantDatasets.visaApplications(db.models["visa-application"]),
      assistantDatasets.blogPosts(db.models.blog),
    ],
  });
  router.use("/assistant", assistantRouter);
} else {
  logger.warn("[assistant] ANTHROPIC_API_KEY not configured — admin assistant disabled");
}

export { runReminderSweep as runVisaReminderSweep };

export default router;
