import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };

test('staff share quick replies for their WhatsApp number', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, inbox } = fixture;
  const { token } = await createApi({ origin })('/session/login', { method: 'POST', body: fixtureUser });
  const api = createApi({ origin, token });

  await assert.rejects(createApi({ origin })('/quick-replies'), { status: 401 });
  assert.deepEqual((await api('/quick-replies')).items, []);

  const checklist = await api('/quick-replies', { method: 'POST', body: { title: ' Schengen checklist ', text: ' Here is the checklist. ' } });
  assert.equal(checklist.title, 'Schengen checklist');
  assert.equal(checklist.text, 'Here is the checklist.');
  await api('/quick-replies', { method: 'POST', body: { title: 'Bank details', text: 'Our bank details are below.' } });
  await assert.rejects(api('/quick-replies', { method: 'POST', body: { title: 'schengen CHECKLIST', text: 'x' } }), { status: 409 });
  await assert.rejects(api('/quick-replies', { method: 'POST', body: { title: '', text: 'x' } }), { status: 400 });
  await assert.rejects(api('/quick-replies', { method: 'POST', body: { title: 'Empty', text: '   ' } }), { status: 400 });
  await assert.rejects(api('/quick-replies', { method: 'POST', body: { title: 'x'.repeat(61), text: 'x' } }), { status: 400 });

  assert.deepEqual((await api('/quick-replies')).items.map((reply) => reply.title), ['Bank details', 'Schengen checklist']);

  const edited = await api(`/quick-replies/${checklist.id}`, { method: 'PATCH', body: { title: 'Schengen checklist', text: 'Updated checklist.' } });
  assert.equal(edited.text, 'Updated checklist.');
  await assert.rejects(api('/quick-replies/not-an-id', { method: 'PATCH', body: { title: 'a', text: 'b' } }), { status: 404 });
  await assert.rejects(api('/quick-replies/0123456789abcdef01234567', { method: 'PATCH', body: { title: 'a', text: 'b' } }), { status: 404 });

  const other = await inbox.models.QuickReply.create({ businessNumberId: 'another-number', title: 'Elsewhere', text: 'Not ours' });
  await assert.rejects(api(`/quick-replies/${other._id}`, { method: 'PATCH', body: { title: 'a', text: 'b' } }), { status: 404 });
  await api(`/quick-replies/${other._id}`, { method: 'DELETE' });
  assert.ok(await inbox.models.QuickReply.findById(other._id));

  await api(`/quick-replies/${checklist.id}`, { method: 'DELETE' });
  assert.deepEqual((await api('/quick-replies')).items.map((reply) => reply.title), ['Bank details']);
});
