import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workingWeights, estimateStart } from '../js/logic/working.js';
import { normalizeMeta } from '../js/logic/goals.js';

const w = (date, sets, extra) => ({ id: date, date, entries: [{ exerciseId: 'a', sets: sets.map(([reps, kg]) => ({ reps, kg })) }], ...extra });
const train = w('2026-12-22T19:00:00.000Z', [[8, 30], [8, 40], [6, 45]], { duration: 4000 });
const typed = (kg, date, id = 'x') => ({ id, exerciseId: 'a', kg, date });

test('start is the first set and max the heaviest set of the last workout', () => {
  const older = w('2026-12-01T19:00:00.000Z', [[5, 60]]);
  assert.deepEqual(workingWeights('a', [typed(35, '2026-12-01T10:00:00.000Z')], [train, older]), { start: 30, max: 45, reps: 6, estimated: false });
});

test('a weight typed after the workout wins, one typed before or a seed does not', () => {
  assert.equal(workingWeights('a', [typed(50, '2026-12-22T21:00:00.000Z')], [train]).max, 50);
  assert.equal(workingWeights('a', [typed(50, '2026-12-22T19:30:00.000Z')], [train]).max, 45); // usred treninga
  assert.equal(workingWeights('a', [typed(50, '2027-01-01T00:00:00.000Z', 'seed-a')], [train]).max, 45);
  const s = workingWeights('a', [], [train], { kg: 35, date: '2026-12-23T08:00:00.000Z' });
  assert.deepEqual([s.start, s.max], [35, 45]);
  assert.equal(workingWeights('a', [typed(20, '2026-12-23T08:00:00.000Z')], [train]).start, 20); // nikad iznad max
});

test('without a workout the start is estimated from max', () => {
  assert.deepEqual(workingWeights('a', [typed(35, '2026-12-01T00:00:00.000Z')], []), { start: 25, max: 35, reps: null, estimated: true });
  assert.deepEqual(workingWeights('a', [], []), { start: null, max: null, reps: null, estimated: false });
  assert.equal(estimateStart(2), 2);
  assert.equal(estimateStart(7.5), 5);
});

test('sets without weight are ignored', () => {
  const body = w('2026-12-23T19:00:00.000Z', [[10, null]]);
  assert.equal(workingWeights('a', [], [train, body]).max, 45);
});

test('typed start survives saving and backup, broken one is dropped', () => {
  const start = { kg: 30, date: '2026-12-23T08:00:00.000Z' };
  assert.deepEqual(normalizeMeta({ a: { start } }), { a: { note: '', goal: null, start } });
  assert.deepEqual(normalizeMeta({ a: { start: { kg: 'x', date: start.date } }, b: { start: { kg: 5 } } }), {});
});
