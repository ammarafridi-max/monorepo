import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };

test('staff save a contact name that survives new WhatsApp profile names', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook } = fixture;
  const { token } = await createApi({ origin })('/session/login', { method: 'POST', body: fixtureUser });
  const api = createApi({ origin, token });
  const from = '15550100000';
  let sequence = 0;
  const inbound = (profile) => postWebhook(envelope({
    contacts: [{ wa_id: from, ...(profile && { profile: { name: profile } }) }],
    messages: [{ id: `wamid.n${sequence += 1}`, from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Hi' } }],
  }));

  await inbound(null);
  const [conversation] = (await api('/conversations')).items;
  assert.equal(conversation.name, null);
  const rename = (name) => api(`/conversations/${conversation.id}/contact`, { method: 'PATCH', body: { name } });

  const saved = await rename('  Sara from the Dubai Mall lead  ');
  assert.equal(saved.name, 'Sara from the Dubai Mall lead');
  assert.equal(saved.savedName, 'Sara from the Dubai Mall lead');
  assert.equal(saved.profileName, null);

  await inbound('Sara K');
  const thread = await api(`/conversations/${conversation.id}`);
  assert.equal(thread.conversation.name, 'Sara from the Dubai Mall lead');
  assert.equal(thread.conversation.profileName, 'Sara K');

  const byLabel = await api('/conversations/search', { method: 'POST', body: { search: 'dubai mall' } });
  assert.equal(byLabel.items.length, 1);
  const byProfile = await api('/conversations/search', { method: 'POST', body: { search: 'sara k' } });
  assert.equal(byProfile.items.length, 1);

  await assert.rejects(rename('x'.repeat(81)), { status: 400 });
  await assert.rejects(rename(42), { status: 400 });
  await assert.rejects(api('/conversations/0123456789abcdef01234567/contact', { method: 'PATCH', body: { name: 'A' } }), { status: 404 });

  const cleared = await rename('');
  assert.equal(cleared.name, 'Sara K');
  assert.equal(cleared.savedName, null);
  assert.equal((await api('/conversations/search', { method: 'POST', body: { search: 'dubai mall' } })).items.length, 0);
});
