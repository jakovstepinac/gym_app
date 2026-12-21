import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKg, stepKg, currentKg, formatKg, seedWeights } from '../js/logic/weights.js';

test('seedWeights adds starting weight only where none exists', () => {
  const exercises = [{ id: 'a', kg: 60 }, { id: 'b', kg: 40 }, { id: 'c', kg: null }];
  const existing = [{ id: 'w1', exerciseId: 'b', kg: 42, date: '2026-12-01' }];
  assert.deepEqual(seedWeights(exercises, existing, '2026-12-21T00:00:00.000Z'),
    [{ id: 'seed-a', exerciseId: 'a', kg: 60, date: '2026-12-21T00:00:00.000Z' }]);
});

test('parseKg', () => {
  assert.equal(parseKg('62,5'), 62.5);
  assert.equal(parseKg(' 60 '), 60);
  assert.equal(parseKg('abc'), null);
  assert.equal(parseKg('-5'), null);
  assert.equal(parseKg(''), null);
});

test('stepKg', () => {
  assert.equal(stepKg(60, 2.5), 62.5);
  assert.equal(stepKg(1, -2.5), 0);
  assert.equal(stepKg(null, -2.5), 0);
  assert.equal(stepKg(null, 2.5), 2.5);
});

test('currentKg', () => {
  assert.equal(currentKg([{ kg: 60, date: '2026-02-01' }, { kg: 50, date: '2026-01-01' }]), 60);
  assert.equal(currentKg([]), null);
});

test('formatKg', () => {
  assert.equal(formatKg(62.5), '62,5 kg');
  assert.equal(formatKg(null), '—');
});

test('parseKg accepts common typing and rejects nonsense', () => {
  assert.equal(parseKg('60,'), 60);
  assert.equal(parseKg(',5'), 0.5);
  assert.equal(parseKg('60 kg'), 60);
  assert.equal(parseKg('60kg'), 60);
  assert.equal(parseKg('7.5'), 7.5);
  assert.equal(parseKg('99999'), null);
  assert.equal(parseKg('1000'), 1000);
  assert.equal(parseKg('6,0,5'), null);
});

test('formatKg uses a decimal comma', () => {
  assert.equal(formatKg(7.5), '7,5 kg');
  assert.equal(formatKg(60), '60 kg');
});
