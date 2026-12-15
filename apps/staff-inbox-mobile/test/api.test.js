import assert from 'node:assert/strict';
import test from 'node:test';
import { countedPageOf, createApi, createOrganizationApi, notificationThread, pagePath } from '../src/api.js';

test('mobile requests use the scoped bearer and keep search terms out of the URL', async () => {
  const requests = [];
  const api = createApi({
    origin: 'https://fixture.example.test/', token: 'fixture',
    fetchImpl: async (...request) => {
      requests.push(request);
      return Response.json({ status: 'success', data: { items: [] } });
    },
  });
  assert.deepEqual(await api('/conversations/search', { method: 'POST', body: { search: '+1 555' } }), { items: [] });
  assert.equal(pagePath('/conversations', { cursor: '1000.id' }), '/conversations?cursor=1000.id');
  const [[url, options]] = requests;
  assert.equal(url, 'https://fixture.example.test/api/staff-inbox/conversations/search');
  assert.equal(options.credentials, 'omit');
  assert.deepEqual(options.headers, { Accept: 'application/json', Authorization: 'Bearer fixture', 'Content-Type': 'application/json' });
  assert.deepEqual(JSON.parse(options.body), { search: '+1 555' });
});

test('session expiry and notification paths are handled by the mobile client', async () => {
  const expired = [];
  const api = createApi({
    origin: 'https://fixture.example.test', token: 'fixture',
    fetchImpl: async () => Response.json({ message: 'Sign in again' }, { status: 401 }),
    onExpired: (token) => expired.push(token),
  });
  await assert.rejects(api('/session'), { status: 401 });
  assert.deepEqual(expired, ['fixture']);
  assert.equal(notificationThread({ conversationId: '000000000000000000000001' }), '000000000000000000000001');
  assert.equal(notificationThread({ conversationId: '../../admin' }), null);
});

test('organization requests reuse a pass and fetch a fresh one when it is rejected', async () => {
  const passes = [];
  const hubApi = async (path, { body }) => {
    passes.push(body.organization);
    return { token: `pass-${passes.length}`, expiresAt: new Date(Date.now() + 900_000).toISOString() };
  };
  const seen = [];
  const api = createOrganizationApi({
    origin: 'https://fixture.example.test', organization: 'travl', hubApi,
    fetchImpl: async (url, options) => {
      seen.push([url, options.headers.Authorization]);
      if (seen.length === 2) return Response.json({ status: 'fail', message: 'expired' }, { status: 401 });
      return Response.json({ message: 'ok', data: [], pagination: { total: 0 } });
    },
  });
  assert.deepEqual(await api('/insurance?page=1'), { message: 'ok', data: [], pagination: { total: 0 } });
  await api('/tickets');
  assert.deepEqual(seen.map(([, auth]) => auth), ['Bearer pass-1', 'Bearer pass-1', 'Bearer pass-2']);
  assert.equal(seen[0][0], 'https://fixture.example.test/api/insurance?page=1');
  assert.deepEqual(passes, ['travl', 'travl']);
});

test('notification taps resolve to an organization and record, ignoring anything malformed', async () => {
  const { notificationTarget } = await import('../src/api.js');
  const conversationId = '0123456789abcdef01234567';
  assert.deepEqual(notificationTarget({ conversationId, organization: 'visawadi', type: 'conversation', id: conversationId }),
    { organization: 'visawadi', type: 'conversation', id: conversationId });
  assert.deepEqual(notificationTarget({ organization: 'emirateslimo', type: 'limoOrder', id: conversationId }),
    { organization: 'emirateslimo', type: 'limoOrder', id: conversationId });
  assert.deepEqual(notificationTarget({ organization: 'mdt', type: 'ticket', id: '../x' }), { organization: 'mdt', type: null, id: null });
  assert.equal(notificationTarget({ organization: 'Bad Org' }), null);
  assert.equal(notificationTarget(null), null);
});

test('counted pages use the session id and stop at the total', () => {
  const first = countedPageOf({ data: [{ sessionId: 'a' }, { _id: 'b' }], total: 3, page: 1, limit: 2 });
  assert.deepEqual(first.items.map((item) => item.id), ['a', 'b']);
  assert.equal(first.total, 3);
  assert.equal(first.nextPage, 2);
  assert.equal(countedPageOf({ data: [{ sessionId: 'c' }], total: 3, page: 2, limit: 2 }).nextPage, null);
  assert.deepEqual(countedPageOf(null), { items: [], total: 0, nextPage: null });
});
