import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestSet, beats, bestFromWorkouts, newRecords, exerciseHistory, trainedWeights } from '../js/logic/records.js';
import { weightGains } from '../js/logic/stats.js';

const s = (reps, kg) => ({ reps, kg });
const wo = (id, date, sets, exerciseId = 'a') => ({ id, date: new Date(date).toISOString(), entries: [{ exerciseId, name: 'A', sets }] });

test('best set: heaviest, then most reps; bodyweight compares reps', () => {
  assert.deepEqual(bestSet([s(10, 60), s(5, 70), s(6, 70)]), s(6, 70));
  assert.deepEqual(bestSet([s(8, null), s(12, null)]), s(12, null));
  assert.equal(bestSet([]), null);
  assert.equal(beats(s(5, 70), s(5, 70)), false);
  assert.equal(beats(s(1, 72.5), s(12, 70)), true);
  assert.equal(beats(s(5, 70), null), false); // prvi put nije rekord
});

test('new records compare with earlier workouts only', () => {
  const old = [wo('1', '2026-12-01T10:00', [s(10, 60)]), wo('2', '2026-12-08T10:00', [s(8, 65)])];
  assert.deepEqual(bestFromWorkouts(old, 'a'), s(8, 65));
  const now = { entries: [{ exerciseId: 'a', name: 'A', sets: [s(8, 65), s(3, 70)] }, { exerciseId: 'novo', name: 'N', sets: [s(5, 100)] }] };
  assert.deepEqual(newRecords(now.entries, old).map(r => [r.exerciseId, r.set]), [['a', s(3, 70)]]);
  assert.deepEqual(newRecords([{ exerciseId: 'a', name: 'A', sets: [s(8, 65)] }], old), []);
});

test('history joins typed weights and real sets; a workout wins on the same day', () => {
  const weights = [
    { id: 'w1', exerciseId: 'a', kg: 50, date: new Date('2026-11-01T10:00').toISOString() },
    { id: 'w2', exerciseId: 'a', kg: 55, date: new Date('2026-12-01T09:00').toISOString() },
    { id: 'w3', exerciseId: 'b', kg: 99, date: new Date('2026-12-02T09:00').toISOString() },
  ];
  const workouts = [wo('2', '2026-12-08T10:00', [s(8, null)]), wo('1', '2026-12-01T18:00', [s(10, 60), s(8, 62.5)])];
  const h = exerciseHistory('a', weights, workouts);
  assert.deepEqual(h.map(p => [p.kg, p.sets?.length ?? 0]), [[50, 0], [62.5, 2], [null, 1]]);
  assert.equal(weights.length, 3);
});

test('weight progress uses workouts even when the typed weight never changes', () => {
  const weights = [{ id: 'w1', exerciseId: 'a', kg: 60, date: new Date('2026-11-01T10:00').toISOString() }];
  const workouts = [wo('1', '2026-12-01T18:00', [s(10, 60)]), wo('2', '2026-12-08T18:00', [s(8, 70)])];
  const g = weightGains([{ id: 'a', name: 'A' }], trainedWeights(weights, workouts));
  assert.deepEqual(g.map(x => [x.from, x.to]), [[60, 70]]);
});

test('typed history points keep their id so a wrong one can be deleted', () => {
  assert.equal(exerciseHistory('a', [{ id: 'w1', exerciseId: 'a', kg: 5, date: new Date().toISOString() }], [])[0].weightId, 'w1');
});
