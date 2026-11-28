import "@travel-suite/utils/sentry";
import { startServer } from "@travel-suite/backend-app/server";
import { connectDB } from "./utils/db.js";
import config from "./utils/config.js";
// must stay above the ./app.js import: routes/index.js builds the domain factories at module load
import "./utils/validateEnv.js";
import app from "./app.js";

import { TicketModel } from "./routes/index.js";
import { startFulfillmentWorker } from "./fulfillment.js";

startServer({
  app,
  config,
  name: "onward365-backend",
  connect: connectDB,
  onListening(server) {
    const stop = startFulfillmentWorker({
      tickets: TicketModel,
      environment: config.nodeEnv === "production" ? "production" : "development",
      endpoint: process.env.DT365_FULFILLMENT_URL,
      token: process.env.DT365_FULFILLMENT_TOKEN,
    });
    if (stop) server.once("close", stop);
  },
});
