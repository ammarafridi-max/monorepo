import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReply, htmlToText, isAutomated, parseGmailMessage, replyRecipients, signOffFor, splitQuoted,
} from '../src/staff-mail/format.js';

const mailbox = 'info@example.test';
const b64 = (text) => Buffer.from(text).toString('base64url');
const headersOf = (map) => Object.entries(map).map(([name, value]) => ({ name, value }));

function gmailMessage({ headers = {}, plain, html, attachments = [], labelIds = ['INBOX', 'UNREAD', 'CATEGORY_PERSONAL'] } = {}) {
  const parts = [];
  if (plain !== undefined) parts.push({ mimeType: 'text/plain', body: { data: b64(plain), size: plain.length } });
  if (html !== undefined) parts.push({ mimeType: 'text/html', body: { data: b64(html), size: html.length } });
  const body = { mimeType: 'multipart/alternative', parts };
  const payload = attachments.length
    ? { mimeType: 'multipart/mixed', parts: [body, ...attachments.map((file) => ({
      mimeType: file.mimeType, filename: file.filename, body: { attachmentId: file.attachmentId, size: file.bytes },
    }))] }
    : body;
  return {
    id: 'm1', threadId: 't1', labelIds, internalDate: '1766400000000',
    payload: {
      ...payload,
      headers: headersOf({
        From: 'Ahmed Khan <ahmed@example.test>', To: mailbox, Subject: 'Schengen visa', 'Message-ID': '<a1@example.test>',
        ...headers,
      }),
    },
  };
}

function decodeRaw(raw) {
  return Buffer.from(raw, 'base64url').toString('utf8');
}

test('plain part wins over html', () => {
  const parsed = parseGmailMessage(gmailMessage({ plain: 'Plain body', html: '<p>Html body</p>' }), mailbox);
  assert.equal(parsed.text, 'Plain body');
});

test('parses headers, ids, direction and dates', () => {
  const parsed = parseGmailMessage(gmailMessage({
    plain: 'Hi', headers: { Cc: 'Sara <sara@example.test>, info@example.test', References: '<a0@example.test>', 'Reply-To': 'reply@example.test' },
  }), mailbox);
  assert.equal(parsed.gmailMessageId, 'm1');
  assert.equal(parsed.gmailThreadId, 't1');
  assert.equal(parsed.direction, 'inbound');
  assert.deepEqual(parsed.from, { name: 'Ahmed Khan', email: 'ahmed@example.test' });
  assert.deepEqual(parsed.to, [{ name: '', email: 'info@example.test' }]);
  assert.deepEqual(parsed.cc.map(({ email }) => email), ['sara@example.test', 'info@example.test']);
  assert.deepEqual(parsed.replyTo, { name: '', email: 'reply@example.test' });
  assert.equal(parsed.subject, 'Schengen visa');
  assert.equal(parsed.messageIdHeader, '<a1@example.test>');
  assert.equal(parsed.references, '<a0@example.test>');
  assert.equal(parsed.sentAt.getTime(), 1766400000000);
  assert.deepEqual(parsed.labelIds, ['INBOX', 'UNREAD', 'CATEGORY_PERSONAL']);
});

test('html-only body becomes text', () => {
  const parsed = parseGmailMessage(gmailMessage({ html: '<p>Hi</p><p>See <a href="https://x.test">link</a></p>' }), mailbox);
  assert.equal(parsed.text, 'Hi\n\nSee link (https://x.test)');
  assert.ok(!parsed.text.includes('<'));
});

test('htmlToText drops styles and scripts, decodes entities and keeps line breaks', () => {
  const text = htmlToText('<style>p{color:red}</style><script>x()</script><div>Tom &amp; Jerry&nbsp;&lt;3</div>Line<br>two &#39;ok&#39;');
  assert.equal(text, "Tom & Jerry <3\nLine\ntwo 'ok'");
});

test('a link whose text is its url is not repeated', () => {
  assert.equal(htmlToText('<a href="https://x.test">https://x.test</a>'), 'https://x.test');
});

test('splits "On ... wrote:" history into quoted', () => {
  const body = 'Thanks, attached.\n\nOn Mon, 21 Dec 2026 at 10:00, Example Travel <info@example.test> wrote:\n> Please send your passport.';
  assert.deepEqual(splitQuoted(body), {
    text: 'Thanks, attached.',
    quoted: 'On Mon, 21 Dec 2026 at 10:00, Example Travel <info@example.test> wrote:\n> Please send your passport.',
  });
});

test('splits a trailing > block into quoted', () => {
  assert.deepEqual(splitQuoted('Yes please\n\n> Do you want the express service?\n> Reply yes'), {
    text: 'Yes please', quoted: '> Do you want the express service?\n> Reply yes',
  });
});

test('quote-only body keeps the quote as text', () => {
  const body = 'On Mon, 21 Dec 2026, Example Travel wrote:\n> Hello';
  assert.deepEqual(splitQuoted(body), { text: body, quoted: '' });
});

test('direction is outbound when From is the mailbox, case-insensitive', () => {
  const parsed = parseGmailMessage(gmailMessage({ plain: 'Hi', headers: { From: 'Example Travel <INFO@example.test>' } }), mailbox);
  assert.equal(parsed.direction, 'outbound');
});

test('attachments are listed with ids, names, types and sizes', () => {
  const parsed = parseGmailMessage(gmailMessage({
    plain: 'See attached',
    attachments: [{ attachmentId: 'att-1', filename: 'passport.pdf', mimeType: 'application/pdf', bytes: 120000 }],
  }), mailbox);
  assert.deepEqual(parsed.attachments, [{ attachmentId: 'att-1', filename: 'passport.pdf', mimeType: 'application/pdf', bytes: 120000 }]);
});

test('isAutomated catches automated senders, list headers and Gmail categories', () => {
  const person = { from: { email: 'ahmed@example.test' }, headers: {}, labelIds: ['INBOX', 'CATEGORY_PERSONAL'] };
  for (const email of ['no-reply@x.test', 'noreply@x.test', 'do-not-reply@x.test', 'notifications@x.test', 'mailer-daemon@x.test', 'alerts@x.test', 'bounce@x.test', 'postmaster@x.test']) {
    assert.equal(isAutomated({ ...person, from: { email } }), true, email);
  }
  for (const headers of [{ 'list-unsubscribe': '<mailto:u@x.test>' }, { 'list-id': 'news.x.test' }, { precedence: 'bulk' }, { precedence: 'list' }, { 'auto-submitted': 'auto-generated' }]) {
    assert.equal(isAutomated({ ...person, headers }), true, JSON.stringify(headers));
  }
  for (const label of ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_UPDATES', 'CATEGORY_FORUMS']) {
    assert.equal(isAutomated({ ...person, labelIds: ['INBOX', label] }), true, label);
  }
  assert.equal(isAutomated({ ...person, headers: { 'auto-submitted': 'no' } }), false);
  assert.equal(isAutomated(person), false);
});

test('parseGmailMessage marks automated mail', () => {
  const parsed = parseGmailMessage(gmailMessage({ plain: 'Receipt', headers: { 'List-Unsubscribe': '<mailto:u@x.test>' } }), mailbox);
  assert.equal(parsed.automated, true);
});

test('replyRecipients uses Reply-To, else From; cc is other To+Cc minus the mailbox and minus duplicates', () => {
  const last = {
    from: { name: 'Ahmed', email: 'ahmed@example.test' },
    replyTo: null,
    to: [{ name: '', email: 'info@example.test' }, { name: 'Sara', email: 'sara@example.test' }],
    cc: [{ name: '', email: 'SARA@example.test' }, { name: 'Omar', email: 'omar@example.test' }, { name: '', email: 'ahmed@example.test' }],
  };
  assert.deepEqual(replyRecipients({ last, mailbox }), {
    to: [{ name: 'Ahmed', email: 'ahmed@example.test' }],
    cc: [{ name: 'Sara', email: 'sara@example.test' }, { name: 'Omar', email: 'omar@example.test' }],
  });
  const withReplyTo = replyRecipients({ last: { ...last, replyTo: { name: '', email: 'desk@example.test' } }, mailbox });
  assert.deepEqual(withReplyTo.to, [{ name: '', email: 'desk@example.test' }]);
});

test('replyRecipients on an outbound last message replies to its recipients', () => {
  const last = {
    from: { name: 'Example Travel', email: 'info@example.test' }, replyTo: null,
    to: [{ name: 'Ahmed', email: 'ahmed@example.test' }], cc: [],
  };
  assert.deepEqual(replyRecipients({ last, mailbox }), { to: [{ name: 'Ahmed', email: 'ahmed@example.test' }], cc: [] });
});

test('buildReply sets Re: once, threading headers and From', () => {
  const raw = buildReply({
    mailbox, fromName: 'Example Travel', to: [{ name: 'Ahmed Khan', email: 'ahmed@example.test' }], cc: [{ name: '', email: 'sara@example.test' }],
    subject: 'Schengen visa', inReplyTo: '<a1@example.test>', references: '<a0@example.test>', text: 'Hello Ahmed', signOff: '\n\nJunaid\nExample Travel',
  });
  const mime = decodeRaw(raw);
  assert.match(mime, /^From: "Example Travel" <info@example\.test>\r$/m);
  assert.match(mime, /^To: "Ahmed Khan" <ahmed@example\.test>\r$/m);
  assert.match(mime, /^Cc: sara@example\.test\r$/m);
  assert.match(mime, /^Subject: Re: Schengen visa\r$/m);
  assert.match(mime, /^In-Reply-To: <a1@example\.test>\r$/m);
  assert.match(mime, /^References: <a0@example\.test> <a1@example\.test>\r$/m);
  assert.match(mime, /^Content-Type: text\/plain; charset="UTF-8"\r$/m);
  const body = mime.split('\r\n\r\n').slice(1).join('\r\n\r\n');
  assert.equal(Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString(), 'Hello Ahmed\n\nJunaid\nExample Travel');
  const again = decodeRaw(buildReply({ mailbox, fromName: 'Example Travel', to: [{ name: '', email: 'a@x.test' }], cc: [], subject: 'RE: Schengen visa', inReplyTo: '<a1@x>', references: '', text: 'x', signOff: '' }));
  assert.match(again, /^Subject: RE: Schengen visa\r$/m);
  assert.match(again, /^References: <a1@x>\r$/m);
});

test('buildReply encodes a non-ASCII subject and names', () => {
  const mime = decodeRaw(buildReply({
    mailbox, fromName: 'Example Travel', to: [{ name: 'أحمد', email: 'ahmed@example.test' }], cc: [],
    subject: 'تأشيرة', inReplyTo: '<a1@x>', references: '', text: 'مرحبا', signOff: '',
  }));
  assert.match(mime, /^Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=\r$/m);
  const encoded = /^Subject: =\?UTF-8\?B\?([^?]+)\?=/m.exec(mime)[1];
  assert.equal(Buffer.from(encoded, 'base64').toString(), 'Re: تأشيرة');
  assert.match(mime, /^To: =\?UTF-8\?B\?[^?]+\?= <ahmed@example\.test>\r$/m);
});

test('buildReply sends multipart/mixed when attachments exist', () => {
  const mime = decodeRaw(buildReply({
    mailbox, fromName: 'Example Travel', to: [{ name: '', email: 'ahmed@example.test' }], cc: [], subject: 'Docs',
    inReplyTo: '<a1@x>', references: '', text: 'Attached', signOff: '',
    attachments: [{ filename: 'checklist.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 data') }],
  }));
  const boundary = /^Content-Type: multipart\/mixed; boundary="([^"]+)"\r$/m.exec(mime)?.[1];
  assert.ok(boundary);
  assert.match(mime, /Content-Disposition: attachment; filename="checklist\.pdf"/);
  const attachmentPart = mime.split(`--${boundary}`)[2];
  const encoded = attachmentPart.split('\r\n\r\n')[1].replace(/\r\n/g, '');
  assert.equal(Buffer.from(encoded, 'base64').toString(), '%PDF-1.4 data');
  assert.ok(mime.trimEnd().endsWith(`--${boundary}--`));
});

test('buildReply rejects header injection in names and subjects', () => {
  const mime = decodeRaw(buildReply({
    mailbox, fromName: 'Example Travel', to: [{ name: 'Evil\r\nBcc: x@y.test', email: 'ahmed@example.test' }], cc: [],
    subject: 'Hi\r\nBcc: x@y.test', inReplyTo: '<a1@x>', references: '', text: 'x', signOff: '',
  }));
  assert.doesNotMatch(mime, /^Bcc:/m);
});

test('signOffFor uses the first name', () => {
  assert.equal(signOffFor('Junaid Khan', 'Example Travel'), '\n\nJunaid\nExample Travel');
  assert.equal(signOffFor('  ', 'Example Travel'), '\n\nExample Travel');
  assert.equal(signOffFor(undefined, 'Example Travel'), '\n\nExample Travel');
});

test('buildReply sets a Message-ID when given', () => {
  const mime = decodeRaw(buildReply({
    mailbox, fromName: 'Example Travel', to: [{ name: '', email: 'a@x.test' }], cc: [], subject: 'Hi',
    inReplyTo: '<a1@x>', references: '', text: 'x', signOff: '', messageId: '<staff-req-1@example.test>',
  }));
  assert.match(mime, /^Message-ID: <staff-req-1@example\.test>\r$/m);
});

test('a text body part stored as an attachment is not listed as an attachment', () => {
  const message = gmailMessage({ plain: 'Short' });
  message.payload.parts.push({ mimeType: 'text/html', filename: '', body: { attachmentId: 'big-html', size: 900000 } });
  const parsed = parseGmailMessage(message, mailbox);
  assert.deepEqual(parsed.attachments, []);
});
