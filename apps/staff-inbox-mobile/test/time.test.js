import assert from 'node:assert/strict';
import test from 'node:test';
import { pagePath, withQuery } from '../src/api.js';
import { clockTime, dayLabel, listTime, replyWindow, sameDay } from '../src/time.js';

test('list and separator labels follow the calendar day, not a 24-hour span', () => {
  const now = new Date(2026, 11, 10, 9, 0);
  assert.equal(listTime(new Date(2026, 11, 9, 23, 30), now), 'Yesterday');
  assert.equal(dayLabel(new Date(2026, 11, 10, 0, 5), now), 'Today');
  assert.equal(dayLabel(new Date(2026, 11, 9, 23, 30), now), 'Yesterday');
  assert.equal(sameDay(new Date(2026, 11, 9, 23, 59), new Date(2026, 11, 10, 0, 1)), false);
  assert.notEqual(listTime(new Date(2026, 11, 1), now), 'Yesterday');
});

test('the reply window counts whole hours and closes', () => {
  const now = Date.UTC(2026, 11, 10, 9);
  assert.deepEqual(replyWindow(new Date(now + 22.9 * 3_600_000).toISOString(), now), { open: true, hours: 22 });
  assert.deepEqual(replyWindow(new Date(now + 20 * 60_000).toISOString(), now), { open: true, hours: 1 });
  assert.deepEqual(replyWindow(new Date(now - 1).toISOString(), now), { open: false, hours: 0 });
  assert.equal(replyWindow(null, now).open, false);
});

test('a cursor joins a path that already carries the unread filter', () => {
  assert.equal(pagePath('/conversations?unread=1', { cursor: '1000.id' }), '/conversations?unread=1&cursor=1000.id');
  assert.equal(pagePath('/conversations?unread=1'), '/conversations?unread=1');
});

test('list queries drop empty filters and encode search terms', () => {
  assert.equal(withQuery('/leads', { page: 2, status: undefined, search: '' }), '/leads?page=2');
  assert.equal(withQuery('/applications', { page: 1, queue: 'all', search: 'VW 12&3' }), '/applications?page=1&queue=all&search=VW%2012%263');
});

test('clock times use a 12 hour clock with AM and PM', () => {
  assert.equal(clockTime(new Date(2026, 0, 5, 0, 5)), '12:05 AM');
  assert.equal(clockTime(new Date(2026, 0, 5, 9, 30)), '9:30 AM');
  assert.equal(clockTime(new Date(2026, 0, 5, 12, 0)), '12:00 PM');
  assert.equal(clockTime(new Date(2026, 0, 5, 23, 59)), '11:59 PM');
});
