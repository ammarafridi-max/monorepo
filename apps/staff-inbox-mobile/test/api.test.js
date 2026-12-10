import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi, notificationThread, pagePath } from '../src/api.js';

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
