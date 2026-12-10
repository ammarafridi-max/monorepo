import { createApp } from "@travel-suite/backend-app/app";
import config from "./utils/config.js";
import indexRouter, { stripeWebhookHandler, staffInbox } from "./routes/index.js";

const webhooks = [{ path: "/api/webhook", handler: stripeWebhookHandler }];
if (staffInbox) {
  webhooks.push(
    { method: "get", path: "/api/whatsapp/webhook", raw: false, handler: staffInbox.webhook.verify },
    { path: "/api/whatsapp/webhook", handler: staffInbox.webhook.receive },
  );
}

const app = createApp({
  brandKey: "visawadi",
  config,
  router: indexRouter,
  webhooks,
});

export default app;
