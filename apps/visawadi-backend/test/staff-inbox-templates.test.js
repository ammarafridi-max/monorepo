import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';
import { checkDraft, fromMeta, metaComponents, render } from '../src/inbox/templates.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };

const reminder = {
  displayName: 'Document reminder', category: 'utility', language: 'en',
  body: 'Hi {{1}}, we are still waiting for your {{2}} to continue your {{3}} visa application.',
  variables: [
    { label: 'Customer name', example: 'Fatima', fill: 'name' },
    { label: 'Document', example: 'bank statement', fill: null },
    { label: 'Visa', example: 'Schengen', fill: 'visa' },
  ],
  buttons: ['Send it now', 'I need help'],
};

test('template drafts follow the WhatsApp rules', () => {
  const draft = checkDraft(reminder);
  assert.equal(draft.name, 'document_reminder');
  assert.equal(draft.category, 'UTILITY');
  assert.deepEqual(metaComponents(draft)[0].example.body_text, [['Fatima', 'bank statement', 'Schengen']]);
  assert.equal(render(draft.body, ['Ali', 'passport', 'UK']), 'Hi Ali, we are still waiting for your passport to continue your UK visa application.');

  const rejects = (change, message) => assert.throws(() => checkDraft({ ...reminder, ...change }), message);
  rejects({ body: '{{1}} hello {{2}} and {{3}} there' }, /start or end/);
  rejects({ body: 'Hi {{1}}, about {{2}}{{3}} today' }, /between two variables/);
  rejects({ body: 'Hi {{1}} and {{2}} only.' }, /Number the variables/);
  rejects({ body: 'Hi {{name}}, your {{1}} and {{2}} for {{3}} ok' }, /braces/);
  rejects({ buttons: ['A', 'B', 'C', 'D'] }, /up to 3/);
  rejects({ buttons: ['x'.repeat(26)] }, /25 characters/);
  rejects({ category: 'authentication' }, /Utility or Marketing/);
  rejects({ variables: reminder.variables.map((variable, index) => (index ? variable : { ...variable, fill: 'email' })) }, /filled/);
});

test('templates made in WhatsApp Manager import as sendable only when the app can fill them', () => {
  const plain = fromMeta({
    id: '1', name: 'payment_link', language: 'en', status: 'APPROVED', category: 'UTILITY',
    components: [{ type: 'BODY', text: 'Hi {{1}}, here is your link.', example: { body_text: [['Omar']] } }],
  });
  assert.equal(plain.displayName, 'Payment link');
  assert.deepEqual(plain.variables, [{ label: 'Variable 1', example: 'Omar', fill: null }]);
  assert.equal(plain.sendable, true);
  const withImage = fromMeta({
    id: '2', name: 'promo', language: 'en', status: 'APPROVED', category: 'MARKETING',
    components: [{ type: 'HEADER', format: 'IMAGE' }, { type: 'BODY', text: 'Summer offer' }],
  });
  assert.equal(withImage.sendable, false);
});

test('staff create templates and send them to closed chats', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, inbox, sent, metaTemplates, VisaLead, postWebhook, envelope } = fixture;
  const { token } = await createApi({ origin })('/session/login', { method: 'POST', body: fixtureUser });
  const api = createApi({ origin, token });

  await assert.rejects(createApi({ origin })('/templates'), { status: 401 });
  assert.deepEqual((await api('/templates')).items, []);

  const created = await api('/templates', { method: 'POST', body: reminder });
  assert.equal(created.status, 'PENDING');
  assert.equal(created.sendable, false);
  assert.equal(metaTemplates[0].name, 'document_reminder');
  assert.deepEqual(metaTemplates[0].components.at(-1).buttons.map((button) => button.text), ['Send it now', 'I need help']);
  await assert.rejects(api('/templates', { method: 'POST', body: reminder }), { status: 409 });
  await assert.rejects(api('/templates', { method: 'POST', body: { ...reminder, displayName: 'Rejectme please' } }), {
    status: 422, message: 'Template body has too many variables for its length.',
  });

  metaTemplates[0].status = 'APPROVED';
  metaTemplates.push({
    id: 'tpl-manager', name: 'lead_follow_up', language: 'en', status: 'APPROVED', category: 'MARKETING',
    components: [{ type: 'BODY', text: 'Hi {{1}}, still planning your trip?', example: { body_text: [['Sara']] } }],
  });
  const listed = (await api('/templates?refresh=1')).items;
  assert.deepEqual(listed.map((item) => [item.name, item.status, item.sendable]).sort(), [
    ['document_reminder', 'APPROVED', true], ['lead_follow_up', 'APPROVED', true],
  ]);
  const template = listed.find((item) => item.name === 'document_reminder');
  assert.equal(template.displayName, 'Document reminder');
  assert.equal(template.variables[0].fill, 'name');

  await VisaLead.create({
    firstName: 'Fatima', lastName: 'Al Mansoori', nationality: 'Pakistan', phone: '050 123 4567',
    packageRequested: 'Standard', applicantCount: 1, visaSlug: 'schengen', visaCountryName: 'Schengen', source: 'hero_cta',
  });
  const contact = await inbox.models.Contact.create({ ...inbox.scope, waId: '971501234567', phone: '971501234567', name: 'F A' });
  const conversation = await inbox.models.Conversation.create({ ...inbox.scope, contactId: contact._id, lastInboundAt: new Date(0) });
  const path = `/conversations/${conversation._id}`;
  assert.deepEqual(await api(`${path}/template-fill`), { name: 'Fatima', visa: 'Schengen' });

  await assert.rejects(api(`${path}/replies`, { method: 'POST', body: { clientRequestId: randomUUID(), text: 'hi' } }), { status: 409 });

  const clientRequestId = randomUUID();
  const body = { templateId: template.id, values: ['Fatima', 'bank  statement\n', 'Schengen'], clientRequestId };
  await assert.rejects(api(`${path}/templates`, { method: 'POST', body: { ...body, values: ['Fatima'] } }), { status: 400 });
  const message = await api(`${path}/templates`, { method: 'POST', body });
  assert.equal(message.type, 'template');
  assert.equal(message.status, 'accepted');
  assert.equal(message.text, 'Hi Fatima, we are still waiting for your bank statement to continue your Schengen visa application.');
  assert.deepEqual(message.template, {
    name: 'document_reminder', displayName: 'Document reminder', footer: 'VisaWadi · visawadi.com', buttons: ['Send it now', 'I need help'],
  });
  assert.deepEqual(sent.at(-1), {
    kind: 'template', to: '971501234567', name: 'document_reminder', language: 'en',
    parameters: ['Fatima', 'bank statement', 'Schengen'], callbackData: String(message.id),
  });
  const again = await api(`${path}/templates`, { method: 'POST', body });
  assert.equal(String(again.id), String(message.id));
  assert.equal(sent.filter((item) => item.kind === 'template').length, 1);

  metaTemplates[0].status = 'PAUSED';
  await api('/templates?refresh=1');
  await assert.rejects(api(`${path}/templates`, { method: 'POST', body: { ...body, clientRequestId: randomUUID() } }), { status: 409 });

  const response = await postWebhook(envelope({
    contacts: [{ wa_id: '971501234567', profile: { name: 'F A' } }],
    messages: [{ type: 'button', id: 'wamid.tap', from: '971501234567', timestamp: String(Math.floor(Date.now() / 1000) + 1), button: { text: 'Send it now', payload: 'Send it now' } }],
  }));
  assert.equal(response.status, 200);
  const thread = await api(path);
  assert.ok(thread.items.some((item) => item.direction === 'inbound' && item.text === 'Send it now'));
  assert.ok(new Date(thread.conversation.windowExpiresAt) > new Date());

  const detail = await api(`/templates/${template.id}`);
  assert.deepEqual({ sent: detail.stats.sent, replied: detail.stats.replied }, { sent: 1, replied: 1 });

  metaTemplates.splice(1, 1);
  assert.deepEqual((await api('/templates?refresh=1')).items.map((item) => item.name), ['document_reminder']);
});
