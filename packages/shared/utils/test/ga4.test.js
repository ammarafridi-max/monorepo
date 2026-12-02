import test from 'node:test';
import assert from 'node:assert/strict';
import { reportGa4PurchaseOnce } from '../src/ga4.js';
import { sanitizeAttribution } from '../src/attribution.js';

function fakeModel(doc) {
  const state = { doc, unsets: 0 };
  return {
    state,
    async findOneAndUpdate(query) {
      if (state.doc.attribution?.ga?.purchaseReportedAt) return null;
      assert.equal(query['attribution.ga.purchaseReportedAt'], null);
      const before = structuredClone(state.doc);
      state.doc.attribution = { ...state.doc.attribution, ga: { ...state.doc.attribution?.ga, purchaseReportedAt: new Date() } };
      return before;
    },
    async updateOne() {
      state.unsets += 1;
      delete state.doc.attribution.ga.purchaseReportedAt;
    },
  };
}

const purchase = { transactionId: 'dummy-ticket:abc', value: 99, currency: 'AED', items: [] };

test('reportGa4PurchaseOnce sends once and forwards the stored browser ids', async () => {
  const sent = [];
  const ga4 = { isConfigured: () => true, trackPurchase: async (p) => { sent.push(p); return true; } };
  const Model = fakeModel({ attribution: { ga: { clientId: '111.222', sessionId: '1700000000' } } });

  assert.equal(await reportGa4PurchaseOnce({ ga4, Model, filter: { _id: 1 }, purchase }), true);
  assert.equal(await reportGa4PurchaseOnce({ ga4, Model, filter: { _id: 1 }, purchase }), false);

  assert.equal(sent.length, 1);
  assert.equal(sent[0].clientId, '111.222');
  assert.equal(sent[0].sessionId, '1700000000');
  assert.equal(sent[0].transactionId, 'dummy-ticket:abc');
});

test('reportGa4PurchaseOnce releases the claim when the send fails so a retry can resend', async () => {
  let attempts = 0;
  const ga4 = {
    isConfigured: () => true,
    trackPurchase: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('timeout');
      return true;
    },
  };
  const Model = fakeModel({ attribution: {} });
  const logger = { warn: () => {} };

  assert.equal(await reportGa4PurchaseOnce({ ga4, Model, filter: { _id: 1 }, purchase, logger }), false);
  assert.equal(Model.state.unsets, 1);
  assert.equal(await reportGa4PurchaseOnce({ ga4, Model, filter: { _id: 1 }, purchase, logger }), true);
  assert.equal(attempts, 2);
});

test('reportGa4PurchaseOnce releases the claim when the purchase is not sendable', async () => {
  const ga4 = { isConfigured: () => true, trackPurchase: async () => false };
  const Model = fakeModel({ attribution: {} });

  assert.equal(await reportGa4PurchaseOnce({ ga4, Model, filter: { _id: 1 }, purchase }), false);
  assert.equal(Model.state.unsets, 1);
});

test('reportGa4PurchaseOnce does nothing when GA4 is not configured', async () => {
  const Model = { findOneAndUpdate: () => assert.fail('should not claim') };
  assert.equal(await reportGa4PurchaseOnce({ ga4: { isConfigured: () => false }, Model, filter: {}, purchase }), false);
  assert.equal(await reportGa4PurchaseOnce({ ga4: undefined, Model, filter: {}, purchase }), false);
});

test('sanitizeAttribution keeps well-formed GA ids and drops anything else', () => {
  assert.deepEqual(sanitizeAttribution({ ga: { clientId: '123.456', sessionId: '1700000000' } }).ga, {
    clientId: '123.456',
    sessionId: '1700000000',
  });
  assert.equal(sanitizeAttribution({ ga: { clientId: 'GA1.1.123.456', sessionId: 'abc' } }), undefined);
  assert.equal(sanitizeAttribution({ ga: { purchaseReportedAt: '2026-01-01' } }), undefined);
  assert.equal(sanitizeAttribution({ first: { source: 'google' }, ga: { clientId: '1.2' } }).ga.clientId, '1.2');
});
