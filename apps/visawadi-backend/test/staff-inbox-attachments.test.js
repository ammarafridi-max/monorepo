import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });

test('staff send files and saved places, and incoming media is stored privately', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook, sent, uploads, mediaFiles, stored } = fixture;
  const { token } = await createApi({ origin })('/session/login', post(fixtureUser));
  const api = createApi({ origin, token });
  const from = '15550100000';
  const inbound = (id, message, ahead = 0) => postWebhook(envelope({
    contacts: [{ wa_id: from, profile: { name: 'Fixture Traveller' } }],
    messages: [{ id, from, timestamp: String(Math.floor(Date.now() / 1000) + ahead), ...message }],
  }));
  const upload = (form) => fetch(`${origin}/api/staff-inbox/conversations/${conversationId}/attachments`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
  }).then(async (res) => ({ status: res.status, body: await res.json().catch(() => null) }));
  const fileForm = ({ bytes = 'pdf-bytes', type = 'application/pdf', name = 'checklist.pdf', requestId = randomUUID(), caption } = {}) => {
    const form = new FormData();
    form.append('clientRequestId', requestId);
    if (caption) form.append('caption', caption);
    form.append('file', new Blob([bytes], { type }), name);
    return form;
  };

  mediaFiles.set('media-in-1', Buffer.from('passport-scan'));
  assert.equal((await inbound('wamid.photo', { type: 'image', image: { id: 'media-in-1', mime_type: 'image/jpeg', caption: 'My passport' } })).status, 200);
  const [{ id: conversationId, preview }] = (await api('/conversations')).items;
  assert.equal(preview, 'My passport');
  const thread = () => api(`/conversations/${conversationId}`);
  let photo = (await thread()).items[0];
  assert.equal(photo.type, 'image');
  assert.equal(photo.text, 'My passport');
  assert.equal(photo.media.mimeType, 'image/jpeg');
  const link = await api(`/conversations/${conversationId}/messages/${photo.id}/media`);
  assert.match(link.url, /^https:\/\/files\.fixture\/image\/fixture\/whatsapp-inbox\/.+\.jpg\?ttl=300$/);
  assert.equal([...stored.values()].some((file) => file.bytes === 'passport-scan'.length), true);

  assert.equal((await inbound('wamid.gone', { type: 'document', document: { id: 'media-missing', mime_type: 'application/pdf', filename: 'old.pdf' } })).status, 200);
  const gone = (await thread()).items.find((message) => message.media?.filename === 'old.pdf');
  await assert.rejects(api(`/conversations/${conversationId}/messages/${gone.id}/media`), { status: 410 });
  await assert.rejects(api(`/conversations/${conversationId}/messages/${(await thread()).items.find((m) => !m.media)?.id ?? '0123456789abcdef01234567'}/media`), { status: 404 });

  const requestId = randomUUID();
  const first = await upload(fileForm({ requestId, caption: 'Your checklist' }));
  assert.equal(first.status, 200);
  assert.equal(first.body.data.type, 'document');
  assert.equal(first.body.data.media.filename, 'checklist.pdf');
  assert.equal(first.body.data.status, 'accepted');
  assert.deepEqual(uploads.at(-1), { mimeType: 'application/pdf', filename: 'checklist.pdf' });
  assert.equal(sent.at(-1).caption, 'Your checklist');
  const again = await upload(fileForm({ requestId, caption: 'Your checklist' }));
  assert.equal(again.body.data.id, first.body.data.id);
  assert.equal(uploads.length, 1);

  assert.equal((await upload(fileForm({ type: 'application/zip', name: 'a.zip' }))).status, 415);
  assert.equal((await upload(fileForm({ type: 'image/png', name: 'big.png', bytes: new Uint8Array(5 * 1024 * 1024 + 1) }))).status, 413);
  const noFile = new FormData();
  noFile.append('clientRequestId', randomUUID());
  assert.equal((await upload(noFile)).status, 400);

  const office = await api('/places', post({ name: 'VisaWadi office', address: 'Business Bay, Dubai', latitude: 25.1857, longitude: 55.2721 }));
  await assert.rejects(api('/places', post({ name: 'visawadi OFFICE', latitude: 1, longitude: 1 })), { status: 409 });
  await assert.rejects(api('/places', post({ name: 'Nowhere', latitude: 91, longitude: 0 })), { status: 400 });
  await assert.rejects(api('/places', post({ name: 'Blank', latitude: '', longitude: '' })), { status: 400 });
  assert.equal((await api('/places')).items.length, 1);

  const pin = await api(`/conversations/${conversationId}/locations`, post({ placeId: office.id, clientRequestId: randomUUID() }));
  assert.equal(pin.type, 'location');
  assert.deepEqual(pin.location, { latitude: 25.1857, longitude: 55.2721, name: 'VisaWadi office', address: 'Business Bay, Dubai' });
  assert.equal(sent.at(-1).kind, 'location');
  assert.equal(sent.at(-1).latitude, 25.1857);
  await assert.rejects(api(`/conversations/${conversationId}/locations`, post({ placeId: 'nope', clientRequestId: randomUUID() })), { status: 404 });

  assert.equal((await inbound('wamid.where', { type: 'location', location: { latitude: 25.2, longitude: 55.3, name: 'Home' } }, 5)).status, 200);
  const shared = (await thread()).items.find((message) => message.type === 'location' && message.direction === 'inbound');
  assert.deepEqual(shared.location, { latitude: 25.2, longitude: 55.3, name: 'Home', address: null });
  assert.equal((await api('/conversations')).items[0].preview, 'Location: Home');
});
