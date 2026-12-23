import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });

async function signedIn(t) {
  const fixture = await createFixture({ uri, mail: true });
  t.after(() => fixture.close());
  const { token } = await createApi({ origin: fixture.origin })('/session/login', post(fixtureUser));
  const api = createApi({ origin: fixture.origin, token });
  const pushNow = () => fixture.postGmailPush();
  return { ...fixture, api, token, pushNow };
}

async function until(check) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (await check()) return;
    await delay(40);
  }
  throw new Error('Timed out waiting for sync');
}

test('lists only inbox threads, newest first, with unread filter and search', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({ from: 'Ahmed Khan <ahmed@example.test>', subject: 'Schengen visa', at: Date.now() - 3000 });
  const read = fakeGmail.deliver({ from: 'Sara Ali <sara@example.test>', subject: 'UK visa', at: Date.now() - 2000 });
  const archived = fakeGmail.deliver({ from: 'Omar <omar@example.test>', subject: 'Old', at: Date.now() - 1000 });
  fakeGmail.markRead(read.threadId);
  await mail.sync.backfill();
  fakeGmail.archive(archived.threadId);
  await mail.sync.syncHistory();
  const all = await api('/mail/threads');
  assert.deepEqual(all.items.map(({ subject }) => subject), ['UK visa', 'Schengen visa']);
  assert.deepEqual(Object.keys(all.items[0]).sort(), ['automated', 'email', 'id', 'lastMessageAt', 'messageCount', 'name', 'snippet', 'subject', 'unread']);
  assert.equal(all.items[0].name, 'Sara Ali');
  assert.equal(all.items[0].email, 'sara@example.test');
  assert.equal(all.nextCursor, null);
  assert.deepEqual((await api('/mail/threads?unread=1')).items.map(({ subject }) => subject), ['Schengen visa']);
  assert.deepEqual((await api('/mail/threads?q=SARA')).items.map(({ subject }) => subject), ['UK visa']);
  assert.deepEqual((await api('/mail/threads?q=schengen')).items.map(({ subject }) => subject), ['Schengen visa']);
  await assert.rejects(api('/mail/threads?cursor=nope'), { status: 400 });
});

test('the list pages with a cursor', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  for (let index = 0; index < 32; index += 1) fakeGmail.deliver({ subject: `Enquiry ${index}`, at: Date.now() - 100_000 + index * 1000 });
  await mail.sync.backfill();
  const first = await api('/mail/threads');
  assert.equal(first.items.length, 30);
  assert.equal(first.items[0].subject, 'Enquiry 31');
  const second = await api(`/mail/threads?cursor=${encodeURIComponent(first.nextCursor)}`);
  assert.deepEqual(second.items.map(({ subject }) => subject), ['Enquiry 1', 'Enquiry 0']);
  assert.equal(second.nextCursor, null);
});

test('thread includes messages oldest first and the lead matched by email', fixtureOption, async (t) => {
  const { api, fakeGmail, mail, VisaLead } = await signedIn(t);
  const { insertedId } = await VisaLead.collection.insertOne({
    firstName: 'Ahmed', lastName: 'Khan', email: 'ahmed@example.test', visaCountryName: 'France', createdAt: new Date(),
  });
  const leadId = String(insertedId);
  const { threadId } = fakeGmail.deliver({ text: 'First', at: Date.now() - 5000 });
  fakeGmail.deliver({ threadId, text: 'Second\n\nOn Mon, VisaWadi wrote:\n> older', at: Date.now() - 1000,
    files: [{ filename: 'passport.pdf', mimeType: 'application/pdf', content: '%PDF passport' }] });
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const detail = await api(`/mail/threads/${summary.id}`);
  assert.equal(detail.thread.id, summary.id);
  assert.equal(detail.mailbox, 'info@visawadi.test');
  assert.deepEqual(detail.messages.map(({ text }) => text), ['First', 'Second']);
  assert.equal(detail.messages[1].quoted, 'On Mon, VisaWadi wrote:\n> older');
  assert.equal(detail.messages[1].attachments[0].filename, 'passport.pdf');
  assert.deepEqual(detail.lead, { id: leadId, name: 'Ahmed Khan', country: 'France' });
  await assert.rejects(api('/mail/threads/000000000000000000000000'), { status: 404 });
  await assert.rejects(api('/mail/threads/bad'), { status: 404 });
});

test('read and archive change Gmail first; a Gmail failure leaves local state unchanged', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  const { threadId } = fakeGmail.deliver({});
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const failure = new Error('Backend Error');
  failure.httpStatus = 500;
  fakeGmail.failNext('modifyThread', failure);
  await assert.rejects(api(`/mail/threads/${summary.id}/read`, { method: 'PATCH' }), { status: 502 });
  assert.equal((await api('/mail/threads')).items[0].unread, true);
  await api(`/mail/threads/${summary.id}/read`, { method: 'PATCH' });
  assert.deepEqual(fakeGmail.modified.at(-1), { id: threadId, addLabelIds: [], removeLabelIds: ['UNREAD'] });
  assert.equal((await api('/mail/threads')).items[0].unread, false);
  fakeGmail.failNext('modifyThread', failure);
  await assert.rejects(api(`/mail/threads/${summary.id}/archive`, post({})), { status: 502 });
  assert.equal((await api('/mail/threads')).items.length, 1);
  await api(`/mail/threads/${summary.id}/archive`, post({}));
  assert.deepEqual(fakeGmail.modified.at(-1), { id: threadId, addLabelIds: [], removeLabelIds: ['INBOX'] });
  assert.equal((await api('/mail/threads')).items.length, 0);
});

test('reply goes to the right recipients in the same Gmail thread with the staff sign-off', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  const { threadId } = fakeGmail.deliver({ from: 'Ahmed Khan <ahmed@example.test>', cc: 'Sara <sara@example.test>', subject: 'Schengen visa' });
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const message = await api(`/mail/threads/${summary.id}/replies`, post({ text: '  Please send your passport.  ', clientRequestId: 'req-1' }));
  assert.equal(fakeGmail.sent.length, 1);
  const { mime, threadId: sentThread } = fakeGmail.sent[0];
  assert.equal(sentThread, threadId);
  assert.match(mime, /^To: "Ahmed Khan" <ahmed@example\.test>\r$/m);
  assert.match(mime, /^Cc: "Sara" <sara@example\.test>\r$/m);
  assert.match(mime, /^Subject: Re: Schengen visa\r$/m);
  assert.match(mime, /^In-Reply-To: <msg-1@fake\.test>\r$/m);
  const body = Buffer.from(mime.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString();
  assert.equal(body, 'Please send your passport.\n\nFixture\nVisaWadi');
  assert.equal(message.direction, 'outbound');
  assert.equal(message.sendState, 'sent');
  const detail = await api(`/mail/threads/${summary.id}`);
  assert.equal(detail.messages.length, 2);
  assert.equal(detail.messages[1].id, message.id);
  await assert.rejects(api(`/mail/threads/${summary.id}/replies`, post({ text: '   ', clientRequestId: 'req-2' })), { status: 400 });
  await assert.rejects(api(`/mail/threads/${summary.id}/replies`, post({ text: 'x'.repeat(10_001), clientRequestId: 'req-3' })), { status: 400 });
  await assert.rejects(api(`/mail/threads/${summary.id}/replies`, post({ text: 'Hi' })), { status: 400 });
});

test('reply with a repeated clientRequestId sends once', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({});
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const request = () => api(`/mail/threads/${summary.id}/replies`, post({ text: 'Once only', clientRequestId: 'same-id' }));
  const results = await Promise.allSettled([request(), request()]);
  const again = await request();
  assert.equal(fakeGmail.sent.length, 1);
  const ok = results.filter(({ status }) => status === 'fulfilled');
  assert.ok(ok.length >= 1);
  for (const { reason } of results.filter(({ status }) => status === 'rejected')) assert.equal(reason.status, 409);
  assert.equal(again.id, ok[0].value.id);
  assert.equal((await api(`/mail/threads/${summary.id}`)).messages.length, 2);
});

test('a failed send can be retried with a new request id', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({});
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const failure = new Error('Backend Error');
  failure.httpStatus = 500;
  fakeGmail.failNext('send', failure);
  await assert.rejects(api(`/mail/threads/${summary.id}/replies`, post({ text: 'Try', clientRequestId: 'first' })), { status: 502 });
  assert.equal((await api(`/mail/threads/${summary.id}`)).messages.length, 1);
  await api(`/mail/threads/${summary.id}/replies`, post({ text: 'Try', clientRequestId: 'second' }));
  assert.equal(fakeGmail.sent.length, 1);
});

test('reply with an attachment sends multipart', fixtureOption, async (t) => {
  const { fakeGmail, mail, origin, token } = await signedIn(t);
  fakeGmail.deliver({});
  await mail.sync.backfill();
  const api = createApi({ origin, token });
  const [summary] = (await api('/mail/threads')).items;
  const form = new FormData();
  form.append('text', 'Checklist attached');
  form.append('clientRequestId', 'with-file');
  form.append('file', new Blob(['%PDF checklist'], { type: 'application/pdf' }), 'checklist.pdf');
  const message = await api(`/mail/threads/${summary.id}/replies`, { method: 'POST', body: form });
  assert.equal(message.sendState, 'sent');
  assert.match(fakeGmail.sent[0].mime, /Content-Type: multipart\/mixed/);
  assert.match(fakeGmail.sent[0].mime, /filename="checklist\.pdf"/);
});

test('attachment link streams bytes with content type; a tampered or expired ticket is 404', fixtureOption, async (t) => {
  const { api, fakeGmail, mail, origin } = await signedIn(t);
  fakeGmail.deliver({ files: [{ filename: 'passport scan.pdf', mimeType: 'application/pdf', content: '%PDF passport bytes' }] });
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const { messages: [message] } = await api(`/mail/threads/${summary.id}`);
  const { path } = await api(`/mail/threads/${summary.id}/messages/${message.id}/attachments/${message.attachments[0].attachmentId}`);
  assert.match(path, /^\/api\/gmail\/attachments\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  const response = await fetch(`${origin}${path}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(response.headers.get('content-disposition'), "inline; filename*=UTF-8''passport%20scan.pdf");
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('content-security-policy'), "default-src 'none'; sandbox");
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.equal(await response.text(), '%PDF passport bytes');
  const [payload, signature] = path.split('/').pop().split('.');
  const flipped = `${payload}.${signature.slice(0, -1)}${signature.endsWith('A') ? 'B' : 'A'}`;
  assert.equal((await fetch(`${origin}/api/gmail/attachments/${flipped}`)).status, 404);
  const forged = JSON.parse(Buffer.from(payload, 'base64url').toString());
  forged.exp = Date.now() - 1000;
  const expired = `${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${signature}`;
  assert.equal((await fetch(`${origin}/api/gmail/attachments/${expired}`)).status, 404);
  await assert.rejects(api(`/mail/threads/${summary.id}/messages/${message.id}/attachments/unknown`), { status: 404 });
});

test('push with a wrong token is 404 and does not sync', fixtureOption, async (t) => {
  const { api, fakeGmail, mail, postGmailPush } = await signedIn(t);
  await mail.sync.backfill();
  fakeGmail.deliver({});
  const response = await postGmailPush('wrong-token-wrong-token-wrong-token');
  assert.equal(response.status, 404);
  await delay(150);
  assert.equal(await mail.models.MailThread.countDocuments(), 0);
  assert.ok(api);
});

test('push with the right token syncs new mail', fixtureOption, async (t) => {
  const { fakeGmail, mail, pushNow, alerts } = await signedIn(t);
  await mail.sync.backfill();
  fakeGmail.deliver({ from: 'Sara Ali <sara@example.test>' });
  const response = await pushNow();
  assert.equal(response.status, 204);
  await until(async () => (await mail.models.MailThread.countDocuments({ inInbox: true })) === 1);
  assert.equal(await alerts.Alert.countDocuments({ key: /^mail-message:/ }), 1);
});

test('routes require a staff session', fixtureOption, async (t) => {
  const { origin } = await signedIn(t);
  const anonymous = createApi({ origin });
  await assert.rejects(anonymous('/mail/threads'), { status: 401 });
});

test('pendingThreads ignores automated, read and archived threads', fixtureOption, async (t) => {
  const { fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({ subject: 'Person' });
  fakeGmail.deliver({ from: 'no-reply@bank.test', subject: 'Statement' });
  const read = fakeGmail.deliver({ subject: 'Read' });
  const archived = fakeGmail.deliver({ subject: 'Archived' });
  fakeGmail.markRead(read.threadId);
  await mail.sync.backfill();
  fakeGmail.archive(archived.threadId);
  await mail.sync.syncHistory();
  assert.equal(await mail.pendingThreads(), 1);
});

test('an html or svg attachment is downloaded as an opaque file, never rendered', fixtureOption, async (t) => {
  const { api, fakeGmail, mail, origin } = await signedIn(t);
  fakeGmail.deliver({ files: [
    { filename: 'invoice.html', mimeType: 'text/html', content: '<script>alert(1)</script>' },
    { filename: 'logo.svg', mimeType: 'image/svg+xml', content: '<svg onload="alert(1)"/>' },
    { filename: 'photo.jpg', mimeType: 'image/jpeg', content: 'jpegbytes' },
  ] });
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const { messages: [message] } = await api(`/mail/threads/${summary.id}`);
  const fetchFile = async (file) => {
    const { path } = await api(`/mail/threads/${summary.id}/messages/${message.id}/attachments/${file.attachmentId}`);
    return fetch(`${origin}${path}`);
  };
  for (const file of message.attachments.slice(0, 2)) {
    const response = await fetchFile(file);
    assert.equal(response.headers.get('content-type'), 'application/octet-stream');
    assert.match(response.headers.get('content-disposition'), /^attachment; filename\*=UTF-8''/);
    assert.equal(response.headers.get('content-security-policy'), "default-src 'none'; sandbox");
  }
  const photo = await fetchFile(message.attachments[2]);
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.match(photo.headers.get('content-disposition'), /^inline;/);
});

test('a send that Gmail accepted but reported as failed is not sent twice on retry', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({});
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const failure = new Error('Backend Error');
  failure.httpStatus = 503;
  fakeGmail.failAfter('send', failure);
  const reply = () => api(`/mail/threads/${summary.id}/replies`, post({ text: 'Only once', clientRequestId: 'ambiguous-1' }));
  await assert.rejects(reply(), { status: 502 });
  assert.equal(fakeGmail.sent.length, 1);
  const message = await reply();
  assert.equal(message.sendState, 'sent');
  assert.equal(fakeGmail.sent.length, 1);
  assert.match(fakeGmail.sent[0].mime, /^Message-ID: <staff-ambiguous-1@visawadi\.test>\r$/m);
  assert.equal((await api(`/mail/threads/${summary.id}`)).messages.length, 2);
});

test('a definite send failure can be retried with the same request id', fixtureOption, async (t) => {
  const { api, fakeGmail, mail } = await signedIn(t);
  fakeGmail.deliver({});
  await mail.sync.backfill();
  const [summary] = (await api('/mail/threads')).items;
  const failure = new Error('Invalid To header');
  failure.httpStatus = 400;
  fakeGmail.failNext('send', failure);
  const reply = () => api(`/mail/threads/${summary.id}/replies`, post({ text: 'Retry me', clientRequestId: 'definite-1' }));
  await assert.rejects(reply(), { status: 502 });
  const message = await reply();
  assert.equal(message.sendState, 'sent');
  assert.equal(fakeGmail.sent.length, 1);
});
