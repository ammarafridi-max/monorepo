import assert from 'node:assert/strict';
import test from 'node:test';
import { pendingText } from '../src/labels.js';

test('pending counts read as a short line, skipping anything at zero', () => {
  assert.equal(pendingText({ pendingDummyTickets: 1, pendingHotelBookings: 1, pendingChauffeurBookings: 1, unreadChats: 1 }),
    '1 ticket pending • 1 hotel pending • 1 chauffeur booking pending • 1 chat pending');
  assert.equal(pendingText({ pendingDummyTickets: 3, unreadChats: 0, somethingElse: 4 }), '3 tickets pending');
  assert.equal(pendingText({}), '');
  assert.equal(pendingText(null), '');
});
