import { createDb } from "@travel-suite/backend-app/db";
import config from "./config.js";

export const { connectDB, db, identityDb } = createDb({
  mongoUri: config.mongoUri,
  identityDbName: config.staffIdentityDb,
});
