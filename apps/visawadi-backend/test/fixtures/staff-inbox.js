import { randomUUID, createHmac } from 'node:crypto';
import { once } from 'node:events';
import { Router } from 'express';
import mongoose from 'mongoose';
import { createAuthRouter } from '@travel-suite/auth';
import { createApp } from '@travel-suite/backend-app/app';
import { createStaffInbox } from '../../src/inbox/index.js';
import { createInboxRouter } from '../../src/inbox/router.js';

export const fixtureUser = { email: 'operator@example.test', password: 'local-fixture-only' };
const quiet = { info() {}, warn() {}, error() {} };

export async function createFixture({ uri, host = '127.0.0.1', port = 0 }) {
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\//.test(uri ?? '')) {
    throw new Error('Use a dedicated local MongoDB replica set for inbox fixtures.');
  }
  const db = await mongoose.createConnection(uri, {
    dbName: `inbox_fixture_${randomUUID().replaceAll('-', '')}`, serverSelectionTimeoutMS: 5000,
  }).asPromise();
  const sent = [];
  const pushed = [];
  let code;
  const config = {
    enabled: true, wabaId: '101', phoneNumberId: '102',
    accessToken: 'fixture-graph', appSecret: 'fixture-app', verifyToken: 'fixture-verify', sessionDays: 7,
  };
  const graph = {
    async sendText(payload) {
      sent.push(payload);
      return { wamid: `wamid.fixture-out-${sent.length}` };
    },
  };
  const inbox = createStaffInbox({
    db, config, logger: quiet, getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user), whatsapp: graph,
    push: {
      async send(token, id) { pushed.push({ token, id }); return { status: 'ok', id: 'mock-ticket' }; },
      async receipt() { return { status: 'ok' }; },
    },
  });
  const { AdminUser, access, router: authRouter, mobileRouter } = createAuthRouter({
    db, organization: 'visawadi', jwtSecret: 'fixture-jwt', nodeEnv: 'test', logger: quiet,
    sendEmail: async ({ textContent }) => { code = /code is (\d{6})/.exec(textContent)[1]; },
    issueMobileSession: inbox.sessions.issue,
  });
  await inbox.prepare();
  await AdminUser.create([
    {
      ...fixtureUser, name: 'Fixture Operator', username: 'testoperator', role: 'agent',
      memberships: [{ organization: 'visawadi', role: 'agent' }, { organization: 'mdt', role: 'admin' }],
    },
    {
      email: 'other@example.test', password: fixtureUser.password, name: 'Other Admin', username: 'testother', role: 'admin',
      memberships: [{ organization: 'mdt', role: 'admin' }],
    },
  ]);

  const router = Router();
  router.use('/auth', authRouter);
  router.use('/staff-inbox', createInboxRouter({ ...inbox, mobileRouter }));
  const app = createApp({
    brandKey: 'visawadi', config: { nodeEnv: 'test', corsOrigins: [] }, router,
    webhooks: [
      { method: 'get', path: '/api/whatsapp/webhook', raw: false, handler: inbox.webhook.verify },
      { path: '/api/whatsapp/webhook', handler: inbox.webhook.receive },
    ],
  });
  const server = app.listen(port, host);
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const envelope = (value, phoneNumberId = config.phoneNumberId, wabaId = config.wabaId) => ({
    object: 'whatsapp_business_account',
    entry: [{ id: wabaId, changes: [{ field: 'messages', value: {
      messaging_product: 'whatsapp', metadata: { phone_number_id: phoneNumberId }, ...value,
    } }] }],
  });
  const incoming = (id = 'wamid.fixture-in', timestamp = Math.floor(Date.now() / 1000), type = 'text') => ({
    contacts: [{ wa_id: '15550100000', profile: { name: 'Fixture Traveller' } }],
    messages: [{ type, id, from: '15550100000', timestamp: String(timestamp), text: { body: 'Hello from a fixture' } }],
  });
  const postWebhook = (payload, secret = config.appSecret) => {
    const body = JSON.stringify(payload);
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    return fetch(`${origin}/api/whatsapp/webhook`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${signature}` }, body,
    });
  };
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.dropDatabase();
    await db.close();
  };
  return { inbox, graph, sent, pushed, config, origin, server, AdminUser, code: () => code, envelope, incoming, postWebhook, close };
}
