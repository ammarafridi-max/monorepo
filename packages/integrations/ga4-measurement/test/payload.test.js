import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPurchasePayload, createGa4MeasurementClient, fallbackClientId } from '../src/index.js';

const now = Date.UTC(2026, 11, 2, 12, 0, 0);

test('buildPurchasePayload ties the purchase to the browser client and session', () => {
  const payload = buildPurchasePayload({
    clientId: '1234567890.1700000000',
    sessionId: '1700000123',
    transactionId: 'insurance:s1',
    value: '150.5',
    currency: 'AED',
    items: [{ item_name: 'Travel Insurance Policy', quantity: 1, price: 150.5 }],
    occurredAt: new Date(now - 60_000),
    now,
  });

  assert.equal(payload.client_id, '1234567890.1700000000');
  assert.equal(payload.timestamp_micros, (now - 60_000) * 1000);
  assert.equal(payload.events[0].name, 'purchase');
  assert.deepEqual(payload.events[0].params, {
    transaction_id: 'insurance:s1',
    value: 150.5,
    currency: 'AED',
    items: [{ item_name: 'Travel Insurance Policy', quantity: 1, price: 150.5 }],
    engagement_time_msec: 1,
    session_id: '1700000123',
  });
});

test('buildPurchasePayload falls back to a stable synthetic client id when the browser sent none', () => {
  const a = buildPurchasePayload({ transactionId: 'dummy-ticket:x', value: 10, currency: 'USD', now });
  const b = buildPurchasePayload({ clientId: 'garbage', transactionId: 'dummy-ticket:x', value: 10, currency: 'USD', now });
  assert.match(a.client_id, /^\d+\.\d+$/);
  assert.equal(a.client_id, b.client_id);
  assert.equal(a.client_id, fallbackClientId('dummy-ticket:x'));
  assert.equal(a.events[0].params.session_id, undefined);
});

test('buildPurchasePayload omits timestamps GA would reject', () => {
  const stale = buildPurchasePayload({ transactionId: 't', value: 1, currency: 'AED', occurredAt: new Date(now - 73 * 3600_000), now });
  const future = buildPurchasePayload({ transactionId: 't', value: 1, currency: 'AED', occurredAt: new Date(now + 60_000), now });
  assert.equal(stale.timestamp_micros, undefined);
  assert.equal(future.timestamp_micros, undefined);
});

test('trackPurchase refuses free, unidentified or currency-less purchases without calling out', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = () => assert.fail('should not send');
  try {
    const client = createGa4MeasurementClient({ measurementId: 'G-TEST', apiSecret: 'secret' });
    assert.equal(await client.trackPurchase({ transactionId: 't', value: 0, currency: 'AED' }), false);
    assert.equal(await client.trackPurchase({ value: 10, currency: 'AED' }), false);
    assert.equal(await client.trackPurchase({ transactionId: 't', value: 10 }), false);
  } finally {
    globalThis.fetch = original;
  }
});

test('trackPurchase posts to the collect endpoint for the configured stream', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return { ok: true, status: 204 };
  };
  try {
    const client = createGa4MeasurementClient({ measurementId: 'G-TEST', apiSecret: 's3cret' });
    assert.equal(await client.trackPurchase({ transactionId: 't1', value: 20, currency: 'AED' }), true);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /^https:\/\/www\.google-analytics\.com\/mp\/collect\?measurement_id=G-TEST&api_secret=s3cret$/);
    assert.equal(calls[0].body.events[0].params.transaction_id, 't1');
  } finally {
    globalThis.fetch = original;
  }
});

test('an unconfigured client never sends', async () => {
  const client = createGa4MeasurementClient({ measurementId: 'G-TEST' });
  assert.equal(client.isConfigured(), false);
  assert.equal(await client.trackPurchase({ transactionId: 't', value: 10, currency: 'AED' }), false);
});
