import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createApi, notificationThread } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });
const readTimestamp = () => String(Math.floor(Date.now() / 1000));

test('VisaWadi staff inbox HTTP and MongoDB round trip', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(fixture.close);
  const { inbox, origin, envelope, incoming, postWebhook, config } = fixture;
  const { Message, Conversation, Session } = inbox.models;
  const { Alert, Device } = fixture.alerts;
  const anonymous = createApi({ origin });
  const expireEvents = [];
  let api;
  let token;
  let conversationId;

  await t.test('existing cookie and CSRF behavior, mobile password and OTP, and restricted access', async () => {
    await assert.rejects(anonymous('/conversations'), { status: 401 });
    await assert.rejects(createApi({ origin, token: 'customer.jwt.token' })('/session'), { status: 401 });
    await assert.rejects(anonymous('/session/login', post({ ...fixtureUser, email: 'customer@example.test' })), { status: 401 });
    await assert.rejects(anonymous('/session/login', post({ ...fixtureUser, email: 'other@example.test' })), { status: 403 });

    const web = await fetch(`${origin}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fixtureUser),
    });
    assert.equal(web.status, 200);
    const cookie = web.headers.get('set-cookie').split(';')[0];
    assert.match(cookie, /^jwt=/);
    assert.equal((await fetch(`${origin}/api/auth/me`, { headers: { cookie } })).status, 200);
    const patch = { method: 'PATCH', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Fixture Operator' }) };
    assert.equal((await fetch(`${origin}/api/auth/me`, patch)).status, 403);
    patch.headers['x-requested-by'] = 'web';
    assert.equal((await fetch(`${origin}/api/auth/me`, patch)).status, 200);
    assert.equal((await fetch(`${origin}/api/staff-inbox/session`, { headers: { cookie } })).status, 401);

    const passwordSession = await anonymous('/session/login', post(fixtureUser));
    await createApi({ origin, token: passwordSession.token })('/session', { method: 'DELETE' });
    await anonymous('/session/otp/request', post({ email: fixtureUser.email }));
    const otp = { email: fixtureUser.email, code: fixture.code() };
    const session = await anonymous('/session/otp/verify', post(otp));
    await assert.rejects(anonymous('/session/otp/verify', post(otp)), { status: 401 });
    token = session.token;
    api = createApi({ origin, token, onExpired: (value) => expireEvents.push(value) });
    assert.equal((await api('/session')).user.email, fixtureUser.email);
    assert.deepEqual((await api('/session')).user.organizations, [
      { key: 'visawadi', name: 'VisaWadi', role: 'agent', inbox: true },
      { key: 'mdt', name: 'My Dummy Ticket', role: 'admin', inbox: false },
    ]);
    const device = { method: 'PUT', body: { token: 'ExpoPushToken[fixture-device]' } };
    const otherSession = await anonymous('/session/login', post(fixtureUser));
    await createApi({ origin, token: otherSession.token })('/device', device);
    await api('/device', device);
    assert.equal(await Session.countDocuments({ pushToken: 'ExpoPushToken[fixture-device]' }), 1);
    const later = new Date(Date.now() + 86_400_000);
    const [operator, outsider] = await Promise.all(['operator@example.test', 'other@example.test'].map((email) => fixture.AdminUser.findOne({ email })));
    await Device.create([
      { token: 'ExpoPushToken[fixture-device]', userId: operator._id, sessionId: operator._id, expiresAt: later },
      { token: 'ExpoPushToken[fixture-outsider]', userId: outsider._id, sessionId: outsider._id, expiresAt: later },
    ]);
  });

  await t.test('signed replay, scope filtering, push deduplication and read marker', async () => {
    const verify = await fetch(`${origin}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=fixture-verify&hub.challenge=1234`);
    assert.equal(await verify.text(), '1234');
    assert.equal((await fetch(`${origin}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1234`)).status, 403);
    assert.equal((await postWebhook(envelope(incoming()), 'wrong')).status, 403);
    assert.equal((await postWebhook(envelope(incoming(), 'wrong'))).status, 200);
    assert.equal((await postWebhook(envelope(incoming(), config.phoneNumberId, 'wrong'))).status, 200);
    assert.equal(await Message.countDocuments(), 0);

    const payload = envelope(incoming());
    const replay = await Promise.all(Array.from({ length: 4 }, () => postWebhook(payload)));
    assert.deepEqual(replay.map(({ status }) => status), [200, 200, 200, 200]);
    assert.equal((await postWebhook(payload)).status, 200);
    assert.equal(await Message.countDocuments(), 1);
    assert.equal(await Alert.countDocuments(), 1);

    const page = await api('/conversations/search', post({ search: 'traveller' }));
    assert.equal(page.unreadCount, 1);
    assert.equal(page.items.length, 1);
    assert.equal((await api('/conversations?unread=1')).items.length, 1);
    assert.equal((await api('/conversations/search', post({ search: 'traveller', unread: true }))).items.length, 1);
    await assert.rejects(api('/conversations/search', post({ search: 'traveller', unread: 'yes' })), { status: 400 });
    conversationId = page.items[0].id;
    assert.equal(await fixture.alerts.runOnce(), true);
    assert.equal(await fixture.alerts.runOnce(), false);
    assert.deepEqual(fixture.pushed, [{
      token: 'ExpoPushToken[fixture-device]', title: 'VisaWadi', body: 'New message from Fixture Traveller',
      data: { type: 'conversation', id: conversationId, conversationId, organization: 'visawadi' }, channelId: 'inbox',
    }]);
    assert.equal(notificationThread(fixture.pushed[0].data), conversationId);
    assert.equal((await api('/conversations/search', post({ search: '+1 (555)' }))).items[0].id, conversationId);

    const foreign = await Conversation.create({ businessNumberId: '999' });
    await assert.rejects(api(`/conversations/${foreign._id}`), { status: 404 });
    const thread = await api(`/conversations/${conversationId}`);
    assert.equal(thread.items[0].text, 'Hello from a fixture');
    await api(`/conversations/${conversationId}/read`, { method: 'PATCH', body: { through: thread.items[0].inboundSequence } });
    assert.equal((await api('/conversations')).unreadCount, 0);
    assert.equal((await api('/conversations?unread=1')).items.length, 0);
    assert.equal((await api('/conversations')).items.length, 1);
  });

  await t.test('persistence failure rolls back and replay commits once', async (step) => {
    const payload = envelope(incoming('wamid.fixture-media', Number(readTimestamp()) - 60, 'image'));
    const insert = step.mock.method(Alert, 'updateOne', async () => { throw new Error('fixture write failure'); });
    assert.equal((await postWebhook(payload)).status, 503);
    assert.equal(await Message.countDocuments(), 1);
    assert.equal((await api('/conversations')).unreadCount, 0);
    insert.mock.restore();
    assert.equal((await postWebhook(payload)).status, 200);
    assert.equal((await postWebhook(payload)).status, 200);
    const list = await api('/conversations');
    assert.equal(list.unreadCount, 1);
    assert.equal(list.items[0].preview, 'Hello from a fixture');
    assert.equal(await Alert.countDocuments(), 2);
    const thread = await api(`/conversations/${conversationId}`);
    assert.deepEqual(thread.items.map(({ type, text }) => [type, text]), [['text', 'Hello from a fixture'], ['image', null]]);
  });

  await t.test('duplicate replies and early or out-of-order provider updates', async (step) => {
    const path = `/conversations/${conversationId}/replies`;
    const payload = { text: 'Fixture reply', clientRequestId: randomUUID() };
    const wamid = 'wamid.early';
    const statusWebhook = (status, callbackId) => postWebhook(envelope({
      statuses: [{ id: wamid, status, timestamp: readTimestamp(), biz_opaque_callback_data: callbackId }],
    }));
    const send = step.mock.method(fixture.graph, 'sendText', async ({ callbackData }) => {
      assert.equal((await statusWebhook('read', callbackData)).status, 200);
      return { wamid };
    });
    const replies = await Promise.all([api(path, post(payload)), api(path, post(payload))]);
    assert.equal(send.mock.callCount(), 1);
    assert.equal(replies[0].id, replies[1].id);
    assert.equal((await api(path, post(payload))).status, 'read');
    assert.equal((await api('/conversations')).items[0].previewRead, true);
    await Conversation.updateOne({ _id: conversationId }, { $unset: { previewMessageId: 1 } });
    assert.equal((await api('/conversations')).items[0].previewRead, true);
    for (const status of ['read', 'sent', 'delivered', 'failed']) {
      assert.equal((await statusWebhook(status)).status, 200);
    }
    assert.equal((await api(path, post(payload))).status, 'read');
    assert.equal(await Message.countDocuments({ wamid }), 1);
    await assert.rejects(api(path, post({ ...payload, text: 'Different text' })), { status: 409 });
    send.mock.restore();

    const timeout = step.mock.method(fixture.graph, 'sendText', async () => { throw new Error('timeout'); });
    const uncertain = { ...payload, clientRequestId: randomUUID() };
    assert.equal((await api(path, post(uncertain))).status, 'unknown');
    assert.equal((await api(path, post(uncertain))).status, 'unknown');
    assert.equal(timeout.mock.callCount(), 1);
    const [{ callbackData }] = timeout.mock.calls[0].arguments;
    assert.equal((await postWebhook(envelope({
      statuses: [{
        id: 'wamid.recovered', status: 'delivered', timestamp: readTimestamp(),
        biz_opaque_callback_data: callbackData,
      }],
    }))).status, 200);
    assert.equal((await api(path, post(uncertain))).status, 'delivered');
    assert.equal((await api('/conversations')).items[0].previewRead, false);
    assert.equal(timeout.mock.callCount(), 1);
    await Conversation.updateOne({ _id: conversationId }, { $set: { lastInboundAt: new Date(0) } });
    await assert.rejects(api(path, post({ ...payload, clientRequestId: randomUUID() })), { status: 409 });
  });

  await t.test('thread pagination, sign-out and session expiry', async () => {
    await Message.insertMany(Array.from({ length: 42 }, (_, index) => ({
      businessNumberId: config.phoneNumberId, conversationId, wamid: `wamid.seed-${index}`,
      direction: 'inbound', type: 'text', sentAt: new Date(1000 * index), status: 'received',
    })));
    const path = `/conversations/${conversationId}`;
    const first = await api(path);
    const tail = await api(`${path}?cursor=${first.nextCursor}`);
    assert.equal(first.items.length, 40);
    assert.equal(new Set([...first.items, ...tail.items].map(({ id }) => id)).size, await Message.countDocuments());
    assert.ok(Date.parse(first.items.at(-1).sentAt) >= Date.parse(tail.items[0].sentAt));

    await api('/session', { method: 'DELETE' });
    assert.equal(await Session.countDocuments({ pushToken: 'ExpoPushToken[fixture-device]' }), 0);
    await Device.deleteMany({ userId: (await fixture.AdminUser.findOne({ email: fixtureUser.email }))._id });
    assert.equal(await fixture.alerts.runOnce(), true);
    assert.equal(fixture.pushed.length, 1);
    await assert.rejects(api('/session'), { status: 401 });
    assert.deepEqual(expireEvents, [token]);
    const next = await anonymous('/session/login', post(fixtureUser));
    await Session.updateMany({}, { $set: { expiresAt: new Date(0) } });
    await assert.rejects(createApi({ origin, token: next.token })('/session'), { status: 401 });
  });
});
