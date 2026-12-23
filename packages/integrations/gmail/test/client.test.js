import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGmailClient } from '../src/index.js';

function stubFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body, headers: init.headers ?? {} });
    const route = routes.find(([match]) => String(url).includes(match));
    const [, status, body] = route ?? ['', 200, {}];
    const payload = typeof body === 'function' ? body(String(url), init) : body;
    return new Response(payload === null ? '' : JSON.stringify(payload), { status });
  };
  return { calls, fetchImpl };
}

const tokenRoute = ['oauth2.googleapis.com/token', 200, { access_token: 'access-1', expires_in: 3600 }];
const base = { clientId: 'client', clientSecret: 'secret', refreshToken: 'refresh', mailbox: 'info@example.test' };

test('refreshes the token once and reuses it until near expiry', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/threads/t1', 200, { id: 't1', messages: [] }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  await gmail.getThread('t1');
  await gmail.getThread('t1');
  const tokenCalls = calls.filter((call) => call.url.includes('oauth2.googleapis.com/token'));
  assert.equal(tokenCalls.length, 1);
  assert.equal(tokenCalls[0].method, 'POST');
  assert.match(String(tokenCalls[0].body), /grant_type=refresh_token/);
  const threadCalls = calls.filter((call) => call.url.includes('/threads/t1'));
  assert.equal(threadCalls[1].headers.Authorization, 'Bearer access-1');
});

test('refreshes again when the token is about to expire', async () => {
  let issued = 0;
  const { calls, fetchImpl } = stubFetch([
    ['oauth2.googleapis.com/token', 200, () => ({ access_token: `access-${++issued}`, expires_in: 30 })],
    ['/threads/t1', 200, { id: 't1' }],
  ]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  await gmail.getThread('t1');
  await gmail.getThread('t1');
  assert.equal(calls.filter((call) => call.url.includes('oauth2')).length, 2);
});

test('scopes every call to the configured mailbox', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/threads', 200, { threads: [{ id: 'a' }], nextPageToken: 'n' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  const result = await gmail.listThreads({ labelIds: ['INBOX'], pageToken: 'p' });
  assert.deepEqual(result, { threads: [{ id: 'a' }], nextPageToken: 'n' });
  const call = calls.find((entry) => entry.url.includes('/threads'));
  assert.ok(call.url.startsWith('https://gmail.googleapis.com/gmail/v1/users/info%40example.test/threads?'));
  assert.match(call.url, /labelIds=INBOX/);
  assert.match(call.url, /pageToken=p/);
});

test('watch sends INBOX filter and returns a Date expiration', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/watch', 200, { historyId: '900', expiration: '1767225600000' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  const result = await gmail.watch({ topicName: 'projects/p/topics/t' });
  assert.equal(result.historyId, '900');
  assert.ok(result.expiration instanceof Date);
  assert.equal(result.expiration.getTime(), 1767225600000);
  const body = JSON.parse(calls.find((call) => call.url.endsWith('/watch')).body);
  assert.deepEqual(body, { topicName: 'projects/p/topics/t', labelIds: ['INBOX'], labelFilterBehavior: 'include' });
});

test('history asks for added messages and label changes', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/history', 200, { history: [{ id: '5' }], historyId: '6' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  const result = await gmail.history({ startHistoryId: '4' });
  assert.deepEqual(result, { history: [{ id: '5' }], historyId: '6', nextPageToken: undefined });
  const url = new URL(calls.find((call) => call.url.includes('/history')).url);
  assert.equal(url.searchParams.get('startHistoryId'), '4');
  assert.deepEqual(url.searchParams.getAll('historyTypes'), ['messageAdded', 'labelAdded', 'labelRemoved']);
});

test('getAttachment decodes base64url to a Buffer', async () => {
  const data = Buffer.from('passport?>bytes').toString('base64url');
  const { fetchImpl } = stubFetch([tokenRoute, ['/attachments/a1', 200, { data, size: 15 }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  const bytes = await gmail.getAttachment({ messageId: 'm1', attachmentId: 'a1' });
  assert.ok(Buffer.isBuffer(bytes));
  assert.equal(bytes.toString(), 'passport?>bytes');
});

test('modifyThread posts the label changes', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/modify', 200, {}]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  await gmail.modifyThread({ id: 't1', removeLabelIds: ['INBOX'] });
  assert.deepEqual(JSON.parse(calls.find((call) => call.url.endsWith('/threads/t1/modify')).body), { addLabelIds: [], removeLabelIds: ['INBOX'] });
});

test('send uploads the raw message with its thread id through the upload endpoint', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/messages/send', 200, { id: 'm9', threadId: 't1' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  const mime = 'From: a@x.test\r\nSubject: Hi\r\n\r\nBody';
  const sent = await gmail.send({ raw: Buffer.from(mime).toString('base64url'), threadId: 't1' });
  assert.deepEqual(sent, { id: 'm9', threadId: 't1' });
  const call = calls.find((entry) => entry.url.includes('/messages/send'));
  assert.equal(call.url, 'https://gmail.googleapis.com/upload/gmail/v1/users/info%40example.test/messages/send?uploadType=multipart');
  const boundary = /boundary=([^;]+)/.exec(call.headers['Content-Type'])?.[1];
  assert.match(call.headers['Content-Type'], /^multipart\/related; boundary=/);
  const body = Buffer.from(call.body).toString();
  assert.match(body, new RegExp(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n\\{"threadId":"t1"\\}\r\n`));
  assert.ok(body.includes(`--${boundary}\r\nContent-Type: message/rfc822\r\n\r\n${mime}\r\n--${boundary}--`));
});

test('findByMessageId searches by rfc822msgid and returns the first id or null', async () => {
  const { calls, fetchImpl } = stubFetch([tokenRoute, ['/messages?', 200, { messages: [{ id: 'm3', threadId: 't1' }] }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  assert.equal(await gmail.findByMessageId('<abc@x.test>'), 'm3');
  const url = new URL(calls.find((call) => call.url.includes('/messages?')).url);
  assert.equal(url.searchParams.get('q'), 'rfc822msgid:<abc@x.test>');
  assert.equal(url.searchParams.get('includeSpamTrash'), 'true');
  const empty = stubFetch([tokenRoute, ['/messages?', 200, { resultSizeEstimate: 0 }]]);
  assert.equal(await createGmailClient({ ...base, fetchImpl: empty.fetchImpl }).findByMessageId('<none@x.test>'), null);
});

test('maps a 404 to an error with httpStatus 404', async () => {
  const { fetchImpl } = stubFetch([tokenRoute, ['/history', 404, { error: { code: 404, message: 'Requested entity was not found.' } }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  await assert.rejects(gmail.history({ startHistoryId: '1' }), (err) => err.httpStatus === 404 && err.message === 'Requested entity was not found.');
});

test('a failed token refresh surfaces as an error', async () => {
  const { fetchImpl } = stubFetch([['oauth2.googleapis.com/token', 400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  await assert.rejects(gmail.getThread('t1'), (err) => err.httpStatus === 400 && /expired or revoked/.test(err.message));
});

test('getProfile returns the mailbox address and current historyId', async () => {
  const { fetchImpl } = stubFetch([tokenRoute, ['/profile', 200, { emailAddress: 'info@example.test', historyId: '777' }]]);
  const gmail = createGmailClient({ ...base, fetchImpl });
  assert.deepEqual(await gmail.getProfile(), { emailAddress: 'info@example.test', historyId: '777' });
});
