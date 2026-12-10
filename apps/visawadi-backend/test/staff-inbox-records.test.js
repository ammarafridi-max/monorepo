import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { whatsappDigits } from '../src/inbox/records.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });

test('lead phones resolve to WhatsApp ids', () => {
  assert.equal(whatsappDigits('+971 50 123 4567'), '971501234567');
  assert.equal(whatsappDigits('050 123 4567'), '971501234567');
  assert.equal(whatsappDigits('00971501234567'), '971501234567');
});

test('agents read and work leads and applications through the inbox session', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, inbox, VisaLead, User, visaApplications } = fixture;
  const anonymous = createApi({ origin });
  const { token } = await anonymous('/session/login', post(fixtureUser));
  const api = createApi({ origin, token });

  const lead = await VisaLead.create({
    firstName: 'Fatima', lastName: 'Al Mansoori', nationality: 'Pakistan', phone: '050 123 4567',
    email: 'fatima@example.test', packageRequested: 'Standard', applicantCount: 2,
    visaSlug: 'schengen', visaCountryName: 'Schengen', source: 'hero_cta',
  });
  await VisaLead.create({
    firstName: 'Rahul', lastName: 'Mehta', nationality: 'India', phone: '+971 55 000 0000', packageRequested: 'Express',
    applicantCount: 1, visaSlug: 'uk', visaCountryName: 'United Kingdom', source: 'package_card', status: 'contacted',
  });
  const contact = await inbox.models.Contact.create({ ...inbox.scope, waId: '971501234567', phone: '971501234567' });
  const conversation = await inbox.models.Conversation.create({ ...inbox.scope, contactId: contact._id });

  await assert.rejects(createApi({ origin })('/leads'), { status: 401 });
  const all = await api('/leads');
  assert.equal(all.total, 2);
  assert.deepEqual(all.counts, { new: 1, contacted: 1 });
  assert.equal(all.nextPage, null);
  assert.equal((await api('/leads?status=contacted')).items[0].name, 'Rahul Mehta');
  assert.equal((await api('/leads?search=fatima')).items.length, 1);
  await assert.rejects(api('/leads?status=bogus'), { status: 400 });

  const detail = await api(`/leads/${lead._id}`);
  assert.equal(detail.conversationId, String(conversation._id));
  assert.equal(detail.email, 'fatima@example.test');
  assert.equal(detail.ipAddress, undefined);
  await assert.rejects(api('/leads/not-an-id'), { status: 404 });

  const moved = await api(`/leads/${lead._id}/status`, { method: 'PATCH', body: { status: 'qualified' } });
  assert.equal(moved.status, 'qualified');
  assert.equal(moved.activity[0].to, 'qualified');
  assert.equal(moved.activity[0].by, 'Fixture Operator');
  await assert.rejects(api(`/leads/${lead._id}/status`, { method: 'PATCH', body: { status: 'won' } }), { status: 400 });
  const noted = await api(`/leads/${lead._id}/notes`, post({ text: 'Called, sending checklist' }));
  assert.equal(noted.notes[0].text, 'Called, sending checklist');
  assert.equal(noted.notes[0].author, 'Fixture Operator');

  const customer = await User.create({ email: 'fatima@example.test', firstName: 'Fatima', lastName: 'Al Mansoori', password: 'fixture-password-1' });
  const application = await visaApplications.VisaApplication.create({
    applicationRef: 'VW-FIXTURE1', user: customer._id, visaLead: lead._id, destinationCountry: 'France', status: 'INFO_PENDING',
  });
  const list = await api('/applications');
  assert.equal(list.items[0].ref, 'VW-FIXTURE1');
  assert.equal(list.items[0].customer, 'Fatima Al Mansoori');
  assert.equal((await api('/applications?queue=escalated')).items.length, 0);
  await assert.rejects(api('/applications?queue=bogus'), { status: 400 });
  const file = await api(`/applications/${application._id}`);
  assert.equal(file.customer.phone, '050 123 4567');
  assert.equal(file.conversationId, String(conversation._id));
  assert.deepEqual(file.applicants, []);
});
