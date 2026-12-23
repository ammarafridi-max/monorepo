import assert from 'node:assert/strict';
import test from 'node:test';
import { attachmentLabel, collapsedLine, recipientsLine, senderLabel, threadPreview } from '../src/mailParts.js';

const mailbox = 'info@visawadi.com';

test('senderLabel prefers the name, then the email', () => {
  assert.equal(senderLabel({ name: 'Ahmed Khan', email: 'ahmed@x.test' }), 'Ahmed Khan');
  assert.equal(senderLabel({ name: null, email: 'ahmed@x.test' }), 'ahmed@x.test');
  assert.equal(senderLabel({ name: '  ', email: '' }), 'Unknown sender');
});

test('recipientsLine shows me for the mailbox and counts the rest', () => {
  assert.equal(recipientsLine({ to: [{ name: '', email: 'INFO@visawadi.com' }], cc: [] }, mailbox), 'to me');
  assert.equal(recipientsLine({ to: [{ name: '', email: mailbox }], cc: [{ name: 'Sara', email: 's@x.test' }, { name: '', email: 'o@x.test' }] }, mailbox), 'to me, Sara +1');
  assert.equal(recipientsLine({ to: [{ name: 'Ahmed', email: 'a@x.test' }], cc: [] }, mailbox), 'to Ahmed');
  assert.equal(recipientsLine({ to: [], cc: [] }, mailbox), '');
});

test('threadPreview uses the subject or a placeholder', () => {
  assert.deepEqual(threadPreview({ subject: 'UK visa', snippet: 'Hello' }), { subject: 'UK visa', snippet: 'Hello' });
  assert.deepEqual(threadPreview({ subject: '  ', snippet: '' }), { subject: '(no subject)', snippet: '' });
});

test('attachmentLabel formats sizes in KB under 1 MB and MB above', () => {
  assert.equal(attachmentLabel({ filename: 'passport.pdf', bytes: 1_258_291 }), 'passport.pdf · 1.2 MB');
  assert.equal(attachmentLabel({ filename: 'photo.jpg', bytes: 52_000 }), 'photo.jpg · 51 KB');
  assert.equal(attachmentLabel({ filename: 'tiny.txt', bytes: 300 }), 'tiny.txt · 1 KB');
  assert.equal(attachmentLabel({ filename: '', bytes: 0 }), 'Attachment');
});

test('collapsedLine is the first non-empty line, capped at 90 characters', () => {
  assert.equal(collapsedLine({ text: '\n\nHi Ahmed,\nThanks' }), 'Hi Ahmed,');
  assert.equal(collapsedLine({ text: 'x'.repeat(100) }), `${'x'.repeat(89)}…`);
  assert.equal(collapsedLine({ text: '', quoted: '> old' }), '> old');
  assert.equal(collapsedLine({ text: '' }), '');
});
