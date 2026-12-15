import assert from 'node:assert/strict';
import test from 'node:test';
import { createWhatsAppClient } from '../src/index.js';

test('Graph keeps the legacy text contract and supports an optional callback ID and timeout', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body), signal: options.signal });
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.fixture' }] }));
  });
  const config = { accessToken: 'fixture', phoneNumberId: '102' };
  const payload = { to: '15550100000', text: 'Hello', replyToWamid: 'wamid.inbound' };
  assert.deepEqual(await createWhatsAppClient(config).sendText(payload), { wamid: 'wamid.fixture' });
  assert.deepEqual(requests[0], {
    url: 'https://graph.facebook.com/v23.0/102/messages',
    body: {
      messaging_product: 'whatsapp', recipient_type: 'individual', to: payload.to, type: 'text',
      text: { preview_url: false, body: payload.text }, context: { message_id: payload.replyToWamid },
    },
    signal: undefined,
  });
  await createWhatsAppClient({ ...config, timeoutMs: 15_000 }).sendText({ ...payload, callbackData: 'opaque-fixture-id' });
  assert.equal(requests[1].body.biz_opaque_callback_data, 'opaque-fixture-id');
  assert.ok(requests[1].signal instanceof AbortSignal);
});

test('Graph sends and clears a reaction on a message', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.reaction' }] }));
  });
  const client = createWhatsAppClient({ accessToken: 'fixture', phoneNumberId: '102' });
  assert.deepEqual(await client.sendReaction({ to: '15550100000', wamid: 'wamid.target', emoji: '👍' }), { wamid: 'wamid.reaction' });
  await client.sendReaction({ to: '15550100000', wamid: 'wamid.target', emoji: '' });
  assert.deepEqual(requests, [
    { messaging_product: 'whatsapp', recipient_type: 'individual', to: '15550100000', type: 'reaction', reaction: { message_id: 'wamid.target', emoji: '👍' } },
    { messaging_product: 'whatsapp', recipient_type: 'individual', to: '15550100000', type: 'reaction', reaction: { message_id: 'wamid.target', emoji: '' } },
  ]);
});
