import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOrderConversionCounter, createOrderSalesLister } from '../src/tracking.js';

const fakeModel = (rows) => {
  const calls = [];
  return {
    calls,
    find(filter, projection) {
      calls.push({ filter, projection });
      return { lean: async () => rows };
    },
    async aggregate(pipeline) {
      calls.push({ pipeline });
      return rows;
    },
  };
};

const range = { from: new Date('2026-12-01T00:00:00Z'), to: new Date('2026-12-02T00:00:00Z') };

test('lists paid orders from every source for one channel', async () => {
  const insurance = fakeModel([
    { createdAt: new Date('2026-12-01T10:00:00Z'), attribution: { last: { campaign: 'Spring', content: 'ad1', gclid: 'g1', capturedAt: new Date('2026-12-01T09:00:00Z') } } },
  ]);
  const tickets = fakeModel([
    { paidAt: new Date('2026-12-01T12:00:00Z'), attribution: { first: { gclid: 'g2' }, last: { campaign: 'Search' } } },
  ]);
  const list = createOrderSalesLister([
    { model: () => insurance, paid: { paymentStatus: 'PAID' } },
    { model: () => tickets, paid: { paymentStatus: 'PAID' }, dateField: 'paidAt' },
    { model: () => undefined, paid: {} },
  ])('google_ads');

  const sales = await list(range);

  assert.deepEqual(insurance.calls[0].filter, {
    paymentStatus: 'PAID',
    createdAt: { $gte: range.from, $lt: range.to },
    'attribution.last.channel': 'google_ads',
  });
  assert.deepEqual(tickets.calls[0].filter.paidAt, { $gte: range.from, $lt: range.to });
  assert.deepEqual(sales, [
    { createdAt: new Date('2026-12-01T10:00:00Z'), campaign: 'Spring', content: 'ad1', gclid: 'g1', clickedAt: new Date('2026-12-01T09:00:00Z') },
    { createdAt: new Date('2026-12-01T12:00:00Z'), campaign: 'Search', content: undefined, gclid: 'g2', clickedAt: undefined },
  ]);
});

test('reads a nested paid date', async () => {
  const bookings = fakeModel([{ payment: { paidAt: new Date('2026-12-01T08:00:00Z') }, attribution: { last: {} } }]);
  const sales = await createOrderSalesLister([
    { model: () => bookings, paid: {}, dateField: 'payment.paidAt' },
  ])('meta_ads')(range);
  assert.deepEqual(sales[0].createdAt, new Date('2026-12-01T08:00:00Z'));
});

test('counts ChatGPT orders and revenue per currency', async () => {
  const bookings = fakeModel([
    { _id: 'AED', orders: 2, amount: 1200.456 },
    { _id: 'USD', orders: 1, amount: 90 },
  ]);
  const count = createOrderConversionCounter({
    model: () => bookings,
    paid: { 'payment.status': 'paid' },
    amount: 'payment.amount',
    currency: 'payment.currency',
  });

  const result = await count(range);

  const [match, group] = bookings.calls[0].pipeline;
  assert.equal(match.$match['payment.status'], 'paid');
  assert.deepEqual(match.$match.createdAt, { $gte: range.from, $lt: range.to });
  assert.deepEqual(group.$group._id, '$payment.currency');
  assert.deepEqual(group.$group.amount, { $sum: '$payment.amount' });
  assert.deepEqual(result, { orders: 3, revenue: [{ currency: 'AED', amount: 1200.46 }, { currency: 'USD', amount: 90 }] });
});

test('returns nothing when the model is not registered', async () => {
  const count = createOrderConversionCounter({ model: () => undefined, paid: {}, amount: 'a', currency: 'c' });
  assert.deepEqual(await count(range), { orders: 0, revenue: [] });
});
