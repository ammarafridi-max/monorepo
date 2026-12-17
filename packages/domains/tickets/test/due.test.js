import assert from 'node:assert/strict';
import test from 'node:test';
import { deliveryWindowFilter, dubaiToday, ticketsToDeliverFilter } from '../src/due.js';

const dueToday = (date, today) => date < `${today}~`;
const later = (date, today) => date > `${today}~`;

test('the Dubai day rolls over at midnight in Dubai, not UTC', () => {
  assert.equal(dubaiToday(new Date('2026-12-17T19:59:00Z')), '2026-12-17');
  assert.equal(dubaiToday(new Date('2026-12-17T20:00:00Z')), '2026-12-18');
});

test('tickets to deliver are paid, pending and due by today', () => {
  assert.deepEqual(ticketsToDeliverFilter('2026-12-17'), {
    paymentStatus: 'PAID', orderStatus: 'PENDING',
    $or: [
      { 'ticketDelivery.immediate': true },
      { 'ticketDelivery.deliveryDate': { $in: [null, ''] } },
      { 'ticketDelivery.deliveryDate': { $lt: '2026-12-17~' } },
    ],
  });
});

test('a delivery date counts as due today or earlier, and later only from tomorrow', () => {
  const today = '2026-12-17';
  for (const date of ['2026-12-17', '2026-12-17T09:00:00.000Z', '2026-12-16', '2025-01-01']) {
    assert.equal(dueToday(date, today), true, date);
    assert.equal(later(date, today), false, date);
  }
  for (const date of ['2026-12-18', '2027-01-02']) {
    assert.equal(dueToday(date, today), false, date);
    assert.equal(later(date, today), true, date);
  }
});

test('only now and later narrow the list by delivery date', () => {
  assert.deepEqual(deliveryWindowFilter('later', '2026-12-17'), {
    'ticketDelivery.immediate': { $ne: true }, 'ticketDelivery.deliveryDate': { $gt: '2026-12-17~' },
  });
  assert.ok(deliveryWindowFilter('now', '2026-12-17').$or);
  assert.equal(deliveryWindowFilter(undefined), null);
  assert.equal(deliveryWindowFilter('soon'), null);
});
