import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanValue, insertVariable, prefill, renderTemplate, samplePreview, segmentsOf, templateStatus, variableCount, waitingForReply,
} from '../src/templateParts.js';

const reminder = {
  body: 'Hi {{1}}, we still need your {{2}} for your {{3}} visa.',
  variables: [
    { label: 'Customer name', example: 'Omar', fill: 'name' },
    { label: 'Document', example: 'bank statement', fill: null },
    { label: 'Visa', example: 'UK', fill: 'visa' },
  ],
};

test('template statuses map to the review stages', () => {
  assert.deepEqual(templateStatus('PENDING'), { label: 'In review', tone: 'orange', stage: 'review' });
  assert.equal(templateStatus('APPROVED').stage, 'approved');
  assert.equal(templateStatus('FLAGGED').label, 'Flagged');
});

test('values fill the body and missing ones stay visible', () => {
  assert.equal(renderTemplate(reminder.body, ['Omar', 'passport', 'UK']), 'Hi Omar, we still need your passport for your UK visa.');
  const parts = segmentsOf(reminder.body, ['Omar', '', 'UK']);
  assert.deepEqual(parts.filter((part) => part.missing), [{ text: '{{2}}', variable: 2, missing: true }]);
  assert.equal(samplePreview(reminder), 'Hi Omar, we still need your bank statement for your UK visa.');
  assert.deepEqual(prefill(reminder, { name: 'Sara', visa: null }), ['Sara', '', '']);
  assert.equal(cleanValue('  bank\n statement  '), 'bank statement');
});

test('adding a variable numbers it after the last one and spaces it', () => {
  assert.deepEqual(insertVariable('Hi'), { body: 'Hi {{1}}', cursor: 8, number: 1 });
  assert.equal(insertVariable('Hi {{1}}, your visa', 15).body, 'Hi {{1}}, your {{2}} visa');
  assert.equal(variableCount('Hi {{1}} and {{3}}'), 3);
});

test('a closed chat waits for a reply after a template goes out', () => {
  const template = { direction: 'outbound', type: 'template', status: 'delivered' };
  assert.equal(waitingForReply([template], false), true);
  assert.equal(waitingForReply([template], true), false);
  assert.equal(waitingForReply([{ ...template, status: 'failed' }], false), false);
  assert.equal(waitingForReply([{ direction: 'inbound', type: 'text' }, template], false), false);
  assert.equal(waitingForReply([{ pending: true, state: 'rejected', type: 'template', direction: 'outbound' }, template], false), true);
});
