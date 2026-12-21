import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKg, stepKg, currentKg, formatKg } from '../js/logic/weights.js';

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
  assert.equal(formatKg(62.5), '62.5 kg');
  assert.equal(formatKg(null), '—');
});
