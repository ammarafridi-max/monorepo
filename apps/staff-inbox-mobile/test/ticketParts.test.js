import assert from 'node:assert/strict';
import test from 'node:test';
import { airportCode, canRefund, clockText, deliveryOf, flightRows, passengerName, progressSteps, routeText } from '../src/ticketParts.js';

const now = new Date(2027, 0, 14, 9, 0);
const segment = (from, to, date, time, carrierCode, flightNumber) => ({
  departure: { iataCode: from, date, time }, arrival: { iataCode: to }, carrierCode, flightNumber,
});

test('passenger names put a slash between first and last name', () => {
  assert.equal(passengerName({ title: 'Ms', firstName: 'Lina', lastName: 'Haddad' }), 'Ms Lina / Haddad');
  assert.equal(passengerName({ firstName: 'Lina', lastName: 'Haddad' }), 'Lina / Haddad');
  assert.equal(passengerName({ firstName: 'Lina' }), 'Lina');
});

test('flight rows join connecting segments and keep outbound before return', () => {
  const rows = flightRows({
    flightDetails: {
      departureFlight: { segments: [segment('DXB', 'IST', '2027-01-20', '14:30', 'TK', '761'), segment('IST', 'LHR', '2027-01-20', '20:10', 'TK', '1979')] },
      returnFlight: { segments: [segment('LHR', 'DXB', '2027-01-27', '20:45', 'EK', '004')] },
    },
  });
  assert.deepEqual(rows.map((row) => [row.key, row.from, row.to, row.flights, row.time, row.stops]), [
    ['outbound', 'DXB', 'LHR', 'TK 761', '14:30', 1],
    ['return', 'LHR', 'DXB', 'EK 004', '20:45', 0],
  ]);
  assert.equal(rows[0].day, '20 Jan 2027');
});

test('flight rows fall back to the searched route when no flights were chosen', () => {
  const rows = flightRows({ from: 'DXB', to: 'LHR', departureDate: '2027-01-20', returnDate: '2027-01-27' });
  assert.deepEqual(rows.map((row) => [row.from, row.to]), [['DXB', 'LHR'], ['LHR', 'DXB']]);
  assert.equal(flightRows({ from: 'DXB', to: 'LHR', departureDate: '2027-01-20' }).length, 1);
  assert.equal(routeText({ from: 'DXB', to: 'LHR', type: 'Return' }), 'DXB to LHR · Return');
  assert.equal(flightRows({ from: 'Dubai International Airport (DXB)', to: 'London Heathrow (LHR)', departureDate: '2026-11-07' })[0].day, '07 Nov 2026');
});

test('flight times drop the seconds', () => {
  assert.equal(clockText('17:00:00'), '17:00');
  assert.equal(clockText('7:05'), '07:05');
  assert.equal(clockText(''), null);
});

test('places reduce to their airport code', () => {
  assert.equal(airportCode('Dubai International Airport (DXB)'), 'DXB');
  assert.equal(airportCode('lhr'), 'LHR');
  assert.equal(airportCode('Istanbul IST Airport'), 'IST');
  assert.equal(airportCode('Somewhere'), 'Somewhere');
});

test('delivery reads relative to today', () => {
  const at = (deliveryDate, immediate) => deliveryOf({ ticketDelivery: { deliveryDate, immediate } }, now);
  assert.equal(at(null, true).title, 'Deliver now');
  assert.equal(at('2027-01-14').title, 'Deliver today');
  assert.equal(at('2027-01-15').title, 'Deliver tomorrow');
  assert.equal(at('2027-01-19').title, 'Deliver in 5 days');
  assert.equal(at('2027-01-12').tone, 'late');
  assert.equal(at('').title, 'No delivery date');
});

test('progress follows payment, the reservation and delivery', () => {
  const base = { createdAt: '2027-01-10T10:12:00Z', passengers: [{}, {}], email: 'lina@example.com', paymentStatus: 'PAID', paidAt: '2027-01-10T10:20:00Z', paymentMethod: 'stripe', ticketDelivery: { deliveryDate: '2027-01-14' } };
  const states = (ticket) => progressSteps(ticket, { amount: 'AED 49', now }).map((step) => `${step.state}:${step.title}`);
  assert.deepEqual(states({ ...base, orderStatus: 'PENDING' }), ['done:Booked', 'done:Paid AED 49', 'now:Send reservation today', 'next:Delivered']);
  assert.deepEqual(states({ ...base, orderStatus: 'DELIVERED', reservationSentAt: '2027-01-14T06:00:00Z' }), ['done:Booked', 'done:Paid AED 49', 'done:Reservation sent', 'done:Delivered']);
  assert.deepEqual(states({ ...base, orderStatus: 'DELIVERED' }), ['done:Booked', 'done:Paid AED 49', 'done:Delivered']);
  assert.deepEqual(states({ ...base, paymentStatus: 'REFUNDED', orderStatus: 'REFUNDED' }), ['done:Booked', 'done:Paid AED 49', 'done:Refunded']);
  assert.deepEqual(states({ ...base, paymentStatus: 'UNPAID' }), ['done:Booked', 'now:Not paid yet']);
  const sent = progressSteps({ ...base, orderStatus: 'DELIVERED', reservationSentAt: '2027-01-14T06:00:00Z' }, { now });
  assert.equal(sent[1].badge, 'stripe');
  assert.ok(sent.every((step) => !/passenger|Stripe|lina@example\.com/.test(step.detail)));
  assert.equal(progressSteps({ ...base, paymentMethod: 'paypal', orderStatus: 'PENDING' }, { now })[1].badge, 'paypal');
  const progress = progressSteps({ ...base, orderStatus: 'PROGRESS' }, { now })[2];
  assert.match(progress.detail, /^In progress/);
});

test('only paid card orders can be refunded from the app', () => {
  assert.equal(canRefund({ paymentStatus: 'PAID', transactionId: 'cs_1', paymentMethod: 'stripe' }), true);
  assert.equal(canRefund({ paymentStatus: 'PAID', transactionId: 'cs_1', paymentMethod: 'paypal' }), false);
  assert.equal(canRefund({ paymentStatus: 'REFUNDED', transactionId: 'cs_1' }), false);
  assert.equal(canRefund({ paymentStatus: 'PAID' }), false);
});
