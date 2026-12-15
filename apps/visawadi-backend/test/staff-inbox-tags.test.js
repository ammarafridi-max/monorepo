import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });
const put = (body) => ({ method: 'PUT', body });

test('staff share tags, tag contacts and filter chats by tag', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook } = fixture;
  const { token } = await createApi({ origin })('/session/login', post(fixtureUser));
  const api = createApi({ origin, token });
  let sequence = 0;
  const inbound = (from) => postWebhook(envelope({
    contacts: [{ wa_id: from, profile: { name: `Traveller ${from.slice(-2)}` } }],
    messages: [{ id: `wamid.t${sequence += 1}`, from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Hi' } }],
  }));
  await inbound('15550100001');
  await inbound('15550100002');
  const conversations = (await api('/conversations')).items;
  const [first, second] = conversations;

  const schengen = await api('/tags', post({ name: ' Schengen ', color: 'blue' }));
  const vip = await api('/tags', post({ name: 'VIP', color: 'amber' }));
  assert.equal(schengen.name, 'Schengen');
  await assert.rejects(api('/tags', post({ name: 'schengen', color: 'red' })), { status: 409 });
  await assert.rejects(api('/tags', post({ name: 'Bad', color: 'pink' })), { status: 400 });
  await assert.rejects(api('/tags', post({ name: 'x'.repeat(31), color: 'red' })), { status: 400 });
  assert.deepEqual((await api('/tags')).items.map((tag) => tag.name), ['Schengen', 'VIP']);

  const tagged = await api(`/conversations/${first.id}/tags`, put({ tagIds: [schengen.id, vip.id, schengen.id] }));
  assert.deepEqual(tagged.tags.map((tag) => tag.name), ['Schengen', 'VIP']);
  await assert.rejects(api(`/conversations/${first.id}/tags`, put({ tagIds: ['0123456789abcdef01234567'] })), { status: 409 });
  await assert.rejects(api(`/conversations/${first.id}/tags`, put({ tagIds: 'nope' })), { status: 400 });
  await api(`/conversations/${second.id}/tags`, put({ tagIds: [vip.id] }));

  const listed = (await api('/conversations')).items.find((row) => row.id === first.id);
  assert.deepEqual(listed.tags, tagged.tags);
  assert.deepEqual((await api(`/conversations?tag=${schengen.id}`)).items.map((row) => row.id), [first.id]);
  assert.equal((await api(`/conversations?tag=${vip.id}`)).items.length, 2);
  assert.equal((await api('/conversations/search', post({ search: 'traveller', tag: schengen.id }))).items.length, 1);
  await assert.rejects(api('/conversations?tag=nope'), { status: 400 });
  assert.equal((await api(`/conversations/${first.id}`)).conversation.tags.length, 2);

  await api(`/tags/${vip.id}`, { method: 'PATCH', body: { name: 'Priority', color: 'red' } });
  assert.deepEqual((await api(`/conversations/${second.id}`)).conversation.tags, [{ id: vip.id, name: 'Priority', color: 'red' }]);

  await api(`/tags/${vip.id}`, { method: 'DELETE' });
  assert.deepEqual((await api(`/conversations/${first.id}`)).conversation.tags.map((tag) => tag.name), ['Schengen']);
  assert.deepEqual((await api(`/conversations/${second.id}`)).conversation.tags, []);
  const cleared = await api(`/conversations/${first.id}/tags`, put({ tagIds: [] }));
  assert.deepEqual(cleared.tags, []);
});
