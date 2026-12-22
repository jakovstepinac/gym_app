import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBodyKg, normalizeBody, setBody } from '../js/logic/body.js';

test('body weight: one value per day, sorted, bad data dropped', () => {
  assert.equal(parseBodyKg('82,4'), 82.4);
  assert.equal(parseBodyKg('5'), null);
  assert.equal(parseBodyKg('500'), null);
  const list = setBody(setBody([{ date: '2026-12-20', kg: 82 }], '2026-12-22', 81), '2026-12-22', 81.5);
  assert.deepEqual(list, [{ date: '2026-12-20', kg: 82 }, { date: '2026-12-22', kg: 81.5 }]);
  assert.deepEqual(normalizeBody([{ date: '2026-12-22', kg: 81 }, { date: 'x', kg: 80 }, { date: '2026-12-01', kg: 'a' }, { date: '2026-12-02', kg: 80 }]),
    [{ date: '2026-12-02', kg: 80 }, { date: '2026-12-22', kg: 81 }]);
  assert.deepEqual(normalizeBody(null), []);
});
