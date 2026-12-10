import mongoose from 'mongoose';
import { logger } from '@travel-suite/utils';

export function createDb({ mongoUri, identityDbName }) {
  const db = mongoose.connection;
  return {
    connectDB: async () => {
      await mongoose.connect(mongoUri);
      logger.info('MongoDB connected');
    },
    db,
    identityDb: identityDbName ? db.useDb(identityDbName, { useCache: true }) : db,
  };
}
