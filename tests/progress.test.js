import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsPhotoReminder, fitWithin } from '../js/logic/progress.js';

test('needsPhotoReminder', () => {
  const now = new Date('2026-12-21T10:00:00Z');
  assert.equal(needsPhotoReminder([], now), true);
  assert.equal(needsPhotoReminder([{ date: '2026-11-22T10:00:00Z' }], now), false); // 29 dana
  assert.equal(needsPhotoReminder([{ date: '2026-11-20T10:00:00Z' }], now), true);  // 31 dan
  assert.equal(needsPhotoReminder([{ date: '2026-10-01T10:00:00Z' }, { date: '2026-12-20T10:00:00Z' }], now), false);
});

test('fitWithin', () => {
  assert.deepEqual(fitWithin(3000, 4000), { width: 810, height: 1080 });
  assert.deepEqual(fitWithin(4000, 3000), { width: 1080, height: 810 });
  assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
});

test('fitWithin never returns a zero side', () => {
  assert.deepEqual(fitWithin(10000, 2), { width: 1080, height: 1 });
  assert.deepEqual(fitWithin(2, 10000), { width: 1, height: 1080 });
});
