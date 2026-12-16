import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });
const put = (body) => ({ method: 'PUT', body });

test('staff mute chats for themselves and change tags on many chats at once', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook, alerts } = fixture;
  const { token } = await createApi({ origin })('/session/login', post(fixtureUser));
  const api = createApi({ origin, token });
  const me = (await api('/session')).user.id;
  let sequence = 0;
  const inbound = (from) => postWebhook(envelope({
    contacts: [{ wa_id: from, profile: { name: `Traveller ${from.slice(-2)}` } }],
    messages: [{ id: `wamid.m${sequence += 1}`, from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Hi' } }],
  }));
  await inbound('15550100001');
  await inbound('15550100002');
  await inbound('15550100003');
  const [third, second, first] = (await api('/conversations')).items;
  assert.equal(first.muted, false);

  const muted = await api(`/conversations/${first.id}/mute`, put({ muted: true }));
  assert.equal(muted.muted, true);
  await api(`/conversations/${first.id}/mute`, put({ muted: true }));
  assert.equal((await api(`/conversations/${first.id}`)).conversation.muted, true);
  await assert.rejects(api(`/conversations/${first.id}/mute`, put({ muted: 'yes' })), { status: 400 });
  await assert.rejects(api('/conversations/0123456789abcdef01234567/mute', put({ muted: true })), { status: 404 });

  await inbound('15550100001');
  const mutedAlert = await alerts.Alert.findOne({ 'data.conversationId': first.id }).sort({ createdAt: -1 }).lean();
  assert.deepEqual(mutedAlert.skipUserIds.map(String), [me]);
  await inbound('15550100002');
  const openAlert = await alerts.Alert.findOne({ 'data.conversationId': second.id }).sort({ createdAt: -1 }).lean();
  assert.deepEqual(openAlert.skipUserIds, []);

  const schengen = await api('/tags', post({ name: 'Schengen', color: 'blue' }));
  const vip = await api('/tags', post({ name: 'VIP', color: 'amber' }));
  await api(`/conversations/${first.id}/tags`, put({ tagIds: [vip.id] }));

  const ids = [first.id, second.id, third.id];
  assert.deepEqual(await api('/conversations/bulk', post({ ids, mute: true, addTagIds: [schengen.id] })), { updated: 3, skipped: 0 });
  let rows = (await api('/conversations')).items;
  assert.ok(rows.every((row) => row.muted));
  assert.ok(rows.every((row) => row.tags.some((tag) => tag.id === schengen.id)));
  assert.deepEqual(rows.find((row) => row.id === first.id).tags.map((tag) => tag.name).sort(), ['Schengen', 'VIP']);

  await api('/conversations/bulk', post({ ids: [first.id, second.id], mute: false, removeTagIds: [vip.id, schengen.id] }));
  rows = (await api('/conversations')).items;
  assert.deepEqual(rows.filter((row) => row.muted).map((row) => row.id), [third.id]);
  assert.deepEqual(rows.find((row) => row.id === first.id).tags, []);
  assert.equal(rows.find((row) => row.id === third.id).tags.length, 1);

  const many = [];
  for (let index = 0; index < 10; index += 1) many.push(await api('/tags', post({ name: `Tag ${index}`, color: 'red' })));
  await api(`/conversations/${first.id}/tags`, put({ tagIds: many.map((tag) => tag.id) }));
  assert.deepEqual(await api('/conversations/bulk', post({ ids: [first.id, second.id], addTagIds: [vip.id] })), { updated: 2, skipped: 1 });
  assert.equal((await api(`/conversations/${first.id}`)).conversation.tags.length, 10);
  assert.deepEqual((await api(`/conversations/${second.id}`)).conversation.tags.map((tag) => tag.name), ['VIP']);

  await assert.rejects(api('/conversations/bulk', post({ ids: [], mute: true })), { status: 400 });
  await assert.rejects(api('/conversations/bulk', post({ ids: ['nope'], mute: true })), { status: 400 });
  await assert.rejects(api('/conversations/bulk', post({ ids })), { status: 400 });
  await assert.rejects(api('/conversations/bulk', post({ ids, addTagIds: ['0123456789abcdef01234567'] })), { status: 409 });
  await assert.rejects(api('/conversations/bulk', post({ ids: ['0123456789abcdef01234567'], mute: true })), { status: 404 });
});
