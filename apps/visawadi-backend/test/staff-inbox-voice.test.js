import assert from 'node:assert/strict';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createVoiceEncoder } from '../src/inbox/voice.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const run = (command, args) => new Promise((resolve, reject) => {
  execFile(command, args, (err, stdout) => (err ? reject(err) : resolve(stdout)));
});
const ffmpeg = await run('ffmpeg', ['-version']).then(() => true, () => false);

test('a phone recording becomes a mono Opus voice note', { skip: !ffmpeg && 'ffmpeg is not installed' }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'voice-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const recording = join(dir, 'recording.m4a');
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-ac', '2', '-c:a', 'aac', recording]);
  const voice = await createVoiceEncoder()(await readFile(recording));
  assert.equal(voice.subarray(0, 4).toString(), 'OggS');
  assert.ok(voice.includes(Buffer.from('OpusHead')));
  assert.equal(voice[voice.indexOf(Buffer.from('OpusHead')) + 9], 1);
  await assert.rejects(createVoiceEncoder()(Buffer.from('not audio at all')));
});

test('staff send voice notes that WhatsApp shows as voice messages', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook, sent, uploads, recordings, stored, mediaFiles } = fixture;
  const { token } = await createApi({ origin })('/session/login', { method: 'POST', body: fixtureUser });
  const api = createApi({ origin, token });
  const from = '15550100001';
  mediaFiles.set('voice-in-1', Buffer.from('customer-voice'));
  await postWebhook(envelope({
    contacts: [{ wa_id: from, profile: { name: 'Voice Traveller' } }],
    messages: [{ id: 'wamid.voice-in', from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'audio', audio: { id: 'voice-in-1', mime_type: 'audio/ogg; codecs=opus', voice: true } }],
  }));
  const [{ id: conversationId, preview }] = (await api('/conversations')).items;
  assert.equal(preview, 'Voice message');
  const incoming = (await api(`/conversations/${conversationId}`)).items[0];
  assert.equal(incoming.type, 'audio');
  const link = await api(`/conversations/${conversationId}/messages/${incoming.id}/media`);
  assert.match(link.url, /\.ogg\?ttl=300$/);

  const record = ({ bytes = 'm4a-recording', type = 'audio/mp4', requestId = randomUUID(), seconds = '7.4', replyTo } = {}) => {
    const form = new FormData();
    form.append('clientRequestId', requestId);
    if (seconds !== null) form.append('seconds', seconds);
    if (replyTo) form.append('replyTo', replyTo);
    form.append('file', new Blob([bytes], { type }), 'voice.m4a');
    return fetch(`${origin}/api/staff-inbox/conversations/${conversationId}/voice-notes`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
    }).then(async (res) => ({ status: res.status, body: await res.json().catch(() => null) }));
  };

  const requestId = randomUUID();
  const first = await record({ requestId, replyTo: incoming.id });
  assert.equal(first.status, 200);
  assert.equal(first.body.data.type, 'audio');
  assert.equal(first.body.data.status, 'accepted');
  assert.deepEqual(first.body.data.media, { mimeType: 'audio/ogg', filename: null, bytes: 'OggS:m4a-recording'.length, seconds: 7 });
  assert.equal(first.body.data.replyTo.id, incoming.id);
  assert.deepEqual(uploads.at(-1), { mimeType: 'audio/ogg', filename: 'voice.ogg' });
  assert.equal(sent.at(-1).voice, true);
  assert.equal(sent.at(-1).mimeType, 'audio/ogg');
  assert.equal(sent.at(-1).replyToWamid, 'wamid.voice-in');
  assert.equal([...stored.values()].some((file) => file.bytes === 'OggS:m4a-recording'.length), true);

  const again = await record({ requestId, replyTo: incoming.id });
  assert.equal(again.body.data.id, first.body.data.id);
  assert.equal(uploads.length, 1);
  assert.equal(recordings.length, 1);

  assert.equal((await record({ type: 'application/pdf' })).status, 415);
  assert.equal((await record({ bytes: 'not-audio' })).status, 422);
  assert.equal((await record({ seconds: 'abc' })).body.data.media.seconds, null);
  assert.equal((await record({ seconds: '99999' })).body.data.media.seconds, 600);
  assert.equal((await api('/conversations')).items[0].preview, 'Voice message');
  const sentVoice = (await api(`/conversations/${conversationId}`)).items.find((message) => message.id === first.body.data.id);
  assert.equal(sentVoice.media.seconds, 7);
});
