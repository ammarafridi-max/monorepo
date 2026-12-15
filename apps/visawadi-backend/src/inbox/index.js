import { createWhatsAppClient } from '@travel-suite/whatsapp';
import { createInboxModels } from './models.js';
import { createInboxSessions } from './session.js';
import { createInboxService } from './service.js';
import { createInboxWebhook } from './webhook.js';
import { createExpoPushClient, createPushWorker } from './push.js';

export function createStaffInbox({ db, config, getAdminUser, roleOf, organizationsOf, logger, whatsapp, push, storage }) {
  if (!config.enabled) return null;
  if (!/^\d+$/.test(config.phoneNumberId ?? '') || !/^\d+$/.test(config.wabaId ?? '') ||
      !config.accessToken || !config.appSecret || !config.verifyToken ||
      !Number.isInteger(config.sessionDays) || config.sessionDays < 1 || config.sessionDays > 30) {
    throw new Error('Staff inbox requires a WABA ID, phone number ID, Graph token, app secret, verify token and a 1–30 day session.');
  }

  const scope = { businessNumberId: config.phoneNumberId };
  const models = createInboxModels(db);
  const sessions = createInboxSessions({
    Session: models.Session, getAdminUser, roleOf, organizationsOf, scope, sessionDays: config.sessionDays,
  });
  const service = createInboxService({
    models, scope, whatsapp: whatsapp ?? createWhatsAppClient({ ...config, timeoutMs: 15_000 }), storage, logger,
  });
  const webhook = createInboxWebhook({ config, service, logger });
  const worker = createPushWorker({
    models, scope, sessions, push: push ?? createExpoPushClient({ accessToken: config.expoAccessToken }), logger,
  });

  async function prepare() {
    const hello = await db.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('Staff inbox requires a MongoDB replica set or sharded cluster.');
    await Promise.all(Object.values(models).map(async (model) => {
      await model.createCollection();
      await model.createIndexes();
    }));
  }

  return { models, scope, sessions, service, webhook, worker, prepare };
}
