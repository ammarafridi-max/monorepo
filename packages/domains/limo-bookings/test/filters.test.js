import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBookingFilter } from '../src/filters.js';

test('booking filters keep known statuses, day ranges and created ranges', () => {
  assert.deepEqual(buildBookingFilter({
    status: 'confirmed', paymentStatus: 'paid', pickupFrom: '2026-12-01', pickupTo: '2026-12-31',
    createdFrom: '2026-11-01T00:00:00.000Z',
  }), {
    status: 'confirmed', 'payment.status': 'paid', pickupDate: { $gte: '2026-12-01', $lte: '2026-12-31' },
    createdAt: { $gte: new Date('2026-11-01T00:00:00.000Z') },
  });
});

test('booking filters drop unknown values instead of passing them to the query', () => {
  assert.deepEqual(buildBookingFilter({ status: 'shipped', paymentStatus: { $ne: 'paid' }, pickupFrom: 'tomorrow', createdTo: 'soon' }), {});
});

test('booking search covers names, email and reference, and phone digits only when there are enough', () => {
  const short = buildBookingFilter({ search: 'ab1' }).$or;
  assert.equal(short.length, 4);
  assert.ok(short[3].bookingRef.test('XAB1YZ'));
  const phone = buildBookingFilter({ search: '+971 50 123' }).$or;
  assert.equal(phone.length, 5);
  assert.equal(phone[4].$expr.$regexMatch.regex, '97150123');
  assert.ok(!buildBookingFilter({ search: '(.*)' }).$or[0]['bookingDetails.firstName'].test('anything'));
});
