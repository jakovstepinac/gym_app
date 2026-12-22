import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordsByWorkout } from '../js/logic/records.js';
import { monthSummary, lastTrained, agoText } from '../js/logic/stats.js';
import { workoutSeconds, formatMinutes, sameSets } from '../js/logic/workouts.js';

const wo = (id, d, kg, extra = {}) => ({ id, date: d.toISOString(), day: 'push', entries: [{ exerciseId: 'a', name: 'A', sets: [{ reps: 10, kg }] }], ...extra });

test('records per workout, in date order whatever the list order', () => {
  const list = [wo('3', new Date(2026, 11, 9), 65), wo('1', new Date(2026, 11, 1), 60), wo('2', new Date(2026, 11, 5), 60)];
  const r = recordsByWorkout(list);
  assert.deepEqual([r.get('1'), r.get('2'), r.get('3')], [0, 0, 1]); // prvi put nije rekord
});

test('month summary, also only up to a given day', () => {
  const list = [wo('1', new Date(2026, 10, 3), 60, { duration: 3600 }), wo('2', new Date(2026, 10, 28), 65), wo('3', new Date(2026, 11, 2), 70, { duration: 1800 })];
  const daily = new Set(['2026-11-01', '2026-11-29', '2026-12-01']);
  assert.deepEqual(monthSummary(list, daily, 2026, 10), { workouts: 2, sets: 2, records: 1, avgSeconds: 3600, dailyDays: 2 });
  assert.deepEqual(monthSummary(list, daily, 2026, 10, 22), { workouts: 1, sets: 1, records: 0, avgSeconds: 3600, dailyDays: 1 });
  assert.deepEqual(monthSummary([], new Set(), 2026, 10), { workouts: 0, sets: 0, records: 0, avgSeconds: null, dailyDays: 0 });
});

test('days since each category, by exercise category and calendar day', () => {
  const now = new Date(2026, 11, 22, 8);
  const list = [wo('1', new Date(2026, 11, 21, 23), 60), { ...wo('2', new Date(2026, 11, 13, 9), 60), entries: [{ exerciseId: 'noge', sets: [{ reps: 1, kg: 1 }] }] }];
  assert.deepEqual(lastTrained(list, id => ({ a: 'push', noge: 'legs' }[id]), now), { push: 1, pull: null, legs: 9 });
  assert.deepEqual([null, 0, 1, 9, 21].map(agoText), ['još nije', 'danas', 'jučer', 'prije 9 dana', 'prije 21 dan']);
});

test('workout duration ignores forgetting to press finish', () => {
  const t = Date.parse('2026-12-22T10:00:00Z'), a = { date: new Date(t).toISOString() };
  assert.equal(workoutSeconds({ ...a, lastAt: t + 3_500_000 }, t + 3_600_000), 3600);
  assert.equal(workoutSeconds({ ...a, lastAt: t + 3_600_000 }, t + 20 * 3_600_000), 3600); // zadnja serija
  assert.equal(workoutSeconds(a, t - 5000), null);
  assert.equal(workoutSeconds(a, t + 20 * 3_600_000), null);
  assert.deepEqual([20, 45 * 60, 3600, 3900].map(formatMinutes), ['1 min', '45 min', '1 h', '1 h 5 min']);
});

test('sameSets', () => {
  assert.equal(sameSets([{ exerciseId: 'a', sets: [{ reps: 1, kg: 2 }] }], [{ exerciseId: 'a', sets: [{ reps: 1, kg: 2 }] }]), true);
  assert.equal(sameSets([{ exerciseId: 'a', sets: [{ reps: 1, kg: 2 }] }], [{ exerciseId: 'a', sets: [{ reps: 1, kg: 3 }] }]), false);
});
