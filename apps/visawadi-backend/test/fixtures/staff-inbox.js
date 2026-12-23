import { randomUUID, createHmac } from 'node:crypto';
import { once } from 'node:events';
import { Router } from 'express';
import mongoose from 'mongoose';
import { createAuthRouter } from '@travel-suite/auth';
import { createApp } from '@travel-suite/backend-app/app';
import { createStaffAlerts } from '@travel-suite/backend-app/staff-alerts';
import { createStaffInbox } from '../../src/inbox/index.js';
import { createInboxRouter } from '../../src/inbox/router.js';
import { createInboxOrganizations } from '../../src/inbox/organizations.js';
import { createRecordsRouter } from '../../src/inbox/records.js';
import { createStaffMail } from '@travel-suite/backend-app/staff-mail';
import { createFakeGmail } from './fake-gmail.js';
import { createVisaLeadRouter } from '@travel-suite/visa-leads';
import { createVisaApplicationsRouter } from '@travel-suite/visa-applications';
import { createUsersRouter } from '@travel-suite/users';

export const fixtureUser = { email: 'operator@example.test', password: 'local-fixture-only' };
const quiet = { info() {}, warn() {}, error() {} };

export async function createFixture({ uri, host = '127.0.0.1', port = 0, recordsRouter, staffTokenPublicKey, mail: withMail = false }) {
  if (!/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\//.test(uri ?? '')) {
    throw new Error('Use a dedicated local MongoDB replica set for inbox fixtures.');
  }
  const db = await mongoose.createConnection(uri, {
    dbName: `inbox_fixture_${randomUUID().replaceAll('-', '')}`, serverSelectionTimeoutMS: 5000,
  }).asPromise();
  const sent = [];
  const reactions = [];
  const uploads = [];
  const recordings = [];
  const mediaFiles = new Map();
  const stored = new Map();
  const storage = {
    async saveAuthenticatedFile(buffer, subPath, { resourceType }) {
      const publicId = `fixture/whatsapp-inbox/${subPath}`;
      stored.set(publicId, { bytes: buffer.length, resourceType });
      return { publicId, bytes: buffer.length, resourceType };
    },
    signSecureUrl(publicId, ttl, { resourceType, format }) {
      return `https://files.fixture/${resourceType}/${publicId}${format ? `.${format}` : ''}?ttl=${ttl}`;
    },
  };
  const pushed = [];
  let code;
  const config = {
    enabled: true, wabaId: '101', phoneNumberId: '102',
    accessToken: 'fixture-graph', appSecret: 'fixture-app', verifyToken: 'fixture-verify', sessionDays: 7,
  };
  const metaTemplates = [];
  const graph = {
    async listTemplates() {
      return metaTemplates.map((template) => structuredClone(template));
    },
    async createTemplate({ name, language, category, components }) {
      if (name.includes('rejectme')) {
        const error = new Error('Invalid parameter');
        error.httpStatus = 400;
        error.userMessage = 'Template body has too many variables for its length.';
        throw error;
      }
      const id = `tpl-${metaTemplates.length + 1}`;
      metaTemplates.push({ id, name, language, category, status: 'PENDING', components });
      return { id, status: 'PENDING', category };
    },
    async sendTemplate(payload) {
      sent.push({ kind: 'template', ...payload });
      return { wamid: `wamid.fixture-out-${sent.length}` };
    },
    async sendText(payload) {
      sent.push(payload);
      return { wamid: `wamid.fixture-out-${sent.length}` };
    },
    async sendReaction(payload) {
      reactions.push(payload);
      return { wamid: `wamid.fixture-reaction-${reactions.length}` };
    },
    async sendLocation(payload) {
      sent.push({ kind: 'location', ...payload });
      return { wamid: `wamid.fixture-out-${sent.length}` };
    },
    async uploadMedia({ mimeType, filename }) {
      uploads.push({ mimeType, filename });
      return `media-out-${uploads.length}`;
    },
    async sendMedia(payload) {
      sent.push({ kind: 'media', ...payload });
      return { wamid: `wamid.fixture-out-${sent.length}` };
    },
    async getMediaUrl(mediaId) {
      return mediaFiles.has(mediaId) ? `https://media.fixture/${mediaId}` : null;
    },
    async downloadMedia(url) {
      return mediaFiles.get(url.split('/').pop()) ?? null;
    },
  };
  const alerts = createStaffAlerts({
    db, organization: 'visawadi', title: 'VisaWadi', logger: quiet,
    getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user),
    push: {
      async send(token, message) { pushed.push({ token, ...message }); return { status: 'ok', id: `mock-ticket-${pushed.length}` }; },
      async receipt() { return { status: 'ok' }; },
    },
  });
  const inbox = createStaffInbox({
    db, config, logger: quiet, getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user), whatsapp: graph,
    storage,
    organizationsOf: (user) => createInboxOrganizations({ access, current: 'visawadi', names: { visawadi: 'VisaWadi', mdt: 'My Dummy Ticket' } })(user),
    alerts,
    toVoiceNote: async (buffer) => {
      recordings.push(buffer.toString());
      if (buffer.toString() === 'not-audio') throw new Error('Invalid data found when processing input');
      return Buffer.from(`OggS:${buffer.toString()}`);
    },
  });
  const mailConfig = {
    enabled: true, mailbox: 'info@visawadi.test', topicName: 'projects/fixture/topics/mail',
    clientId: 'fixture-client', clientSecret: 'fixture-secret', refreshToken: 'fixture-refresh', pushToken: 'fixture-push-token-0123456789abcdef',
  };
  const fakeGmail = withMail ? createFakeGmail({ mailbox: mailConfig.mailbox }) : null;
  const mail = withMail ? createStaffMail({
    db, config: mailConfig, gmail: fakeGmail.gmail, alerts, logger: quiet, fromName: 'VisaWadi',
    findContact: async (email) => {
      const lead = await db.model('visa-lead').findOne({ email }).sort({ createdAt: -1 }).lean();
      return lead ? { id: String(lead._id), name: [lead.firstName, lead.lastName].filter(Boolean).join(' '), country: lead.visaCountryName ?? null } : null;
    },
  }) : null;
  const { AdminUser, access, router: authRouter, mobileRouter, middleware: auth } = createAuthRouter({
    db, organization: 'visawadi', jwtSecret: 'fixture-jwt', nodeEnv: 'test', logger: quiet,
    sendEmail: async ({ textContent }) => { code = /code is (\d{6})/.exec(textContent)[1]; },
    issueMobileSession: inbox.sessions.issue,
    staffTokens: { publicKey: staffTokenPublicKey },
  });
  await inbox.prepare();
  await mail?.prepare();
  await alerts.prepare();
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
  const { middleware: userAuth, User } = createUsersRouter({ db, jwtSecret: 'fixture-user-jwt', nodeEnv: 'test' });
  const visaLeads = createVisaLeadRouter({ db, auth, staffAlerts: alerts });
  const visaApplications = createVisaApplicationsRouter({ db, auth, userAuth, User, logger: quiet });
  const records = recordsRouter?.({ inbox }) ?? createRecordsRouter({
    leads: visaLeads.service,
    applications: visaApplications.service,
    models: { VisaLead: db.model('visa-lead'), Contact: inbox.models.Contact, Conversation: inbox.models.Conversation },
    scope: inbox.scope,
  });
  router.use('/staff-inbox', createInboxRouter({ ...inbox, mobileRouter, records, exchange: auth.protect, mail: mail?.router }));
  const app = createApp({
    brandKey: 'visawadi', config: { nodeEnv: 'test', corsOrigins: [] }, router,
    webhooks: [
      { method: 'get', path: '/api/whatsapp/webhook', raw: false, handler: inbox.webhook.verify },
      { path: '/api/whatsapp/webhook', handler: inbox.webhook.receive },
      ...(mail ? [
        { method: 'post', path: '/api/gmail/push/:token', raw: false, handler: mail.push },
        { method: 'get', path: '/api/gmail/attachments/:ticket', raw: false, handler: mail.attachment },
      ] : []),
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
  const postGmailPush = (token = mailConfig.pushToken) => fetch(`${origin}/api/gmail/push/${token}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { data: Buffer.from(JSON.stringify({ emailAddress: mailConfig.mailbox, historyId: '1' })).toString('base64'), messageId: '1' }, subscription: 'fixture' }),
  });
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.dropDatabase();
    await db.close();
  };
  return { mail, fakeGmail, postGmailPush, inbox, alerts, graph, metaTemplates, sent, reactions, uploads, recordings, mediaFiles, stored, pushed, config, origin, server, AdminUser, User, visaApplications, VisaLead: db.model('visa-lead'), code: () => code, envelope, incoming, postWebhook, close };
}
