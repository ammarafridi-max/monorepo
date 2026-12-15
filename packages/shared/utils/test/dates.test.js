import assert from 'node:assert/strict';
import test from 'node:test';
import { instantRange } from '../src/dates.js';

test('instant ranges keep valid bounds and drop the rest', () => {
  assert.deepEqual(instantRange('2026-12-01T00:00:00.000Z', '2026-12-02T23:59:59.999Z'), {
    $gte: new Date('2026-12-01T00:00:00.000Z'), $lte: new Date('2026-12-02T23:59:59.999Z'),
  });
  assert.deepEqual(instantRange('2026-12-01T00:00:00.000Z'), { $gte: new Date('2026-12-01T00:00:00.000Z') });
  assert.deepEqual(instantRange(undefined, '2026-12-02T00:00:00.000Z'), { $lte: new Date('2026-12-02T00:00:00.000Z') });
  assert.equal(instantRange('not a date', ['2026-12-02']), null);
  assert.equal(instantRange(), null);
});
