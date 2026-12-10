import assert from 'node:assert/strict';
import test from 'node:test';
import { createExpoPushClient } from '../src/inbox/push.js';

test('push payload contains generic lock-screen text and only the opaque conversation ID', async () => {
  const calls = [];
  const push = createExpoPushClient({
    accessToken: 'fixture-access',
    fetchImpl: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body) });
      return Response.json({ data: url.endsWith('/send')
        ? { status: 'ok', id: 'fixture-ticket' } : { 'fixture-ticket': { status: 'ok' } } });
    },
  });
  const id = '000000000000000000000001';
  const ticket = await push.send('ExpoPushToken[fixture-device]', id);
  assert.equal(calls[0].body.body, 'New WhatsApp message');
  assert.deepEqual(calls[0].body.data, { conversationId: id });
  assert.deepEqual(calls[0].body, {
    to: 'ExpoPushToken[fixture-device]', title: 'VisaWadi Inbox', body: 'New WhatsApp message',
    data: { conversationId: id }, channelId: 'inbox', sound: 'default', priority: 'high', ttl: 3600,
  });
  assert.deepEqual(await push.receipt(ticket.id), { status: 'ok' });
  assert.deepEqual(calls[1].body, { ids: ['fixture-ticket'] });
});
