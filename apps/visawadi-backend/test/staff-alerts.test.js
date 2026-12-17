import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { createAuthRouter } from '@travel-suite/auth';
import { createExpoPushClient, createStaffAlerts, createStaffDevices, pushChannels } from '@travel-suite/backend-app/staff-alerts';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const quiet = { info() {}, warn() {}, error() {} };

test('staff alerts reach each permitted phone once', fixtureOption, async (t) => {
  const db = await mongoose.createConnection(uri, {
    dbName: `alerts_fixture_${randomUUID().replaceAll('-', '')}`, serverSelectionTimeoutMS: 5000,
  }).asPromise();
  t.after(async () => {
    await db.dropDatabase();
    await db.close();
  });
  const { AdminUser, access } = createAuthRouter({ db, organization: 'emirateslimo', jwtSecret: 'fixture-jwt', nodeEnv: 'test', logger: quiet, sendEmail: async () => {} });
  const pushed = [];
  const receipts = new Map();
  const alerts = createStaffAlerts({
    db, organization: 'emirateslimo', title: 'Emirates Limo', image: 'https://example.test/logo.png', logger: quiet,
    getAdminUser: () => AdminUser, roleOf: (user) => access.roleOf(user),
    push: {
      async send(token, message) {
        pushed.push({ token, ...message });
        return token.includes('gone') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: `receipt-${pushed.length}` };
      },
      async receipt(id) { return receipts.get(id); },
    },
  });
  await alerts.prepare();
  const devices = createStaffDevices({ db });
  const password = 'local-fixture-only';
  const [manager, agent, outsider, retired] = await AdminUser.create([
    { email: 'manager@example.test', password, name: 'Manager', username: 'fixturemanager', role: 'admin', memberships: [{ organization: 'emirateslimo', role: 'admin' }] },
    { email: 'agent@example.test', password, name: 'Agent', username: 'fixtureagent', role: 'agent', memberships: [{ organization: 'emirateslimo', role: 'agent' }] },
    { email: 'outsider@example.test', password, name: 'Outsider', username: 'fixtureoutsider', role: 'agent', memberships: [{ organization: 'visawadi', role: 'agent' }] },
    { email: 'retired@example.test', password, name: 'Retired', username: 'fixtureretired', role: 'agent', status: 'INACTIVE', memberships: [{ organization: 'emirateslimo', role: 'agent' }] },
  ]);
  const later = new Date(Date.now() + 86_400_000);
  const register = (user, token, expiresAt = later, channels) => devices.register({ token: `ExpoPushToken[${token}]`, userId: user._id, sessionId: user._id, expiresAt, channels });
  await register(manager, 'manager', later, ['visawadi', 'emirateslimo']);
  await register(agent, 'agent-gone');
  await register(outsider, 'outsider');
  await register(retired, 'retired');
  await register(manager, 'manager-old', new Date(Date.now() - 1000));

  const booking = { key: 'limo-booking:1', body: 'New booking from Ammar Afridi', data: { type: 'limoOrder', id: '1' } };
  await Promise.all([alerts.notify(booking), alerts.notify(booking), alerts.notify(booking)]);
  await alerts.notify({ ...booking, body: 'Changed' });
  assert.equal(await alerts.Alert.countDocuments(), 1);

  assert.equal(await alerts.runOnce(), true);
  assert.deepEqual(pushed.map(({ token }) => token).sort(), ['ExpoPushToken[agent-gone]', 'ExpoPushToken[manager]']);
  assert.deepEqual(pushed.find(({ token }) => token === 'ExpoPushToken[manager]'), {
    token: 'ExpoPushToken[manager]', title: 'Emirates Limo', body: 'New booking from Ammar Afridi',
    data: { type: 'limoOrder', id: '1', organization: 'emirateslimo' }, channelId: 'emirateslimo', image: 'https://example.test/logo.png',
  });
  assert.equal(pushed.find(({ token }) => token === 'ExpoPushToken[agent-gone]').channelId, 'inbox');
  assert.equal(await devices.Device.countDocuments({ token: 'ExpoPushToken[agent-gone]' }), 0);

  await alerts.notify(booking);
  assert.equal(await alerts.runOnce(), false);
  assert.equal(pushed.length, 2);

  const pending = await alerts.Delivery.findOne({ receiptId: { $ne: null } }).lean();
  receipts.set(pending.receiptId, { status: 'ok' });
  await alerts.Delivery.updateOne({ _id: pending._id }, { $set: { nextAttempt: new Date(0) } });
  assert.equal(await alerts.runOnce(), true);
  assert.ok((await alerts.Delivery.findById(pending._id).lean()).doneAt);
  assert.equal(pushed.length, 2);

  await alerts.notify({ key: 'limo-booking:muted', body: 'New booking from Muted Customer', data: { type: 'limoOrder', id: '3' }, skipUserIds: [manager._id] });
  assert.equal(await alerts.runOnce(), true);
  assert.equal(pushed.length, 2);

  await devices.unregister(manager._id);
  await alerts.notify({ key: 'limo-booking:2', body: 'New booking from Second Customer', data: { type: 'limoOrder', id: '2' } });
  assert.equal(await alerts.runOnce(), true);
  assert.equal(pushed.length, 2);
});

test('push client sends the alert title, body and data on the existing channel', async () => {
  const calls = [];
  const push = createExpoPushClient({
    accessToken: 'fixture-access',
    fetchImpl: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body), auth: options.headers.Authorization });
      return Response.json({ data: url.endsWith('/send') ? { status: 'ok', id: 'fixture-ticket' } : { 'fixture-ticket': { status: 'ok' } } });
    },
  });
  const ticket = await push.send('ExpoPushToken[fixture-device]', { title: 'VisaWadi', body: 'New lead from Ammar Afridi', data: { type: 'lead', id: '1' } });
  assert.deepEqual(calls[0].body, {
    to: 'ExpoPushToken[fixture-device]', title: 'VisaWadi', body: 'New lead from Ammar Afridi',
    data: { type: 'lead', id: '1' }, channelId: 'inbox', sound: 'default', priority: 'high', ttl: 3600,
  });
  assert.equal(calls[0].auth, 'Bearer fixture-access');
  assert.deepEqual(await push.receipt(ticket.id), { status: 'ok' });
  assert.deepEqual(calls[1].body, { ids: ['fixture-ticket'] });

  await push.send('ExpoPushToken[fixture-device]', {
    title: 'VisaWadi', body: 'New lead', data: {}, channelId: 'visawadi', image: 'https://example.test/logo.png',
  });
  assert.equal(calls[2].body.channelId, 'visawadi');
  assert.deepEqual(calls[2].body.richContent, { image: 'https://example.test/logo.png' });
});

test('push channels keep only plain organization keys', () => {
  assert.deepEqual(pushChannels(['visawadi', 'dt365', 'dt365', 'Bad Key', '', 7, 'a'.repeat(41)]), ['visawadi', 'dt365']);
  assert.deepEqual(pushChannels('visawadi'), []);
  assert.equal(pushChannels(Array.from({ length: 30 }, (_, index) => `org${index}`)).length, 20);
});
