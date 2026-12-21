import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekStart, monthCount, weekStreak, weeklyCounts, splitCounts, setsInMonth, weightGains } from '../js/logic/stats.js';

const w = (date, day = 'push', sets = 3) => ({ id: date, date: new Date(date).toISOString(), day, entries: [{ exerciseId: 'a', sets: Array.from({ length: sets }, () => ({ reps: 8, kg: 50 })) }] });
const NOW = new Date(2026, 11, 21, 18, 0); // ponedjeljak 21.12.2026.

test('weekStart is Monday 00:00 local', () => {
  const ws = weekStart(new Date(2026, 11, 27, 23, 0)); // nedjelja
  assert.equal(ws.getDay(), 1);
  assert.equal(ws.getDate(), 21);
  assert.equal(ws.getHours(), 0);
});

test('monthCount counts this calendar month only', () => {
  const list = [w('2026-12-01T10:00'), w('2026-12-20T10:00'), w('2026-11-30T10:00')];
  assert.equal(monthCount(list, NOW), 2);
});

test('weekStreak counts consecutive weeks, current week may be empty', () => {
  // tjedni: 14.12., 7.12., 30.11. imaju trening; 23.11. nema
  const list = [w('2026-12-15T10:00'), w('2026-12-08T10:00'), w('2026-12-02T10:00'), w('2026-11-10T10:00')];
  assert.equal(weekStreak(list, NOW), 3);
  assert.equal(weekStreak([...list, w('2026-12-21T09:00')], NOW), 4);
  assert.equal(weekStreak([w('2026-12-01T10:00')], NOW), 0);
  assert.equal(weekStreak([], NOW), 0);
});

test('weeklyCounts returns n weeks oldest first', () => {
  const list = [w('2026-12-21T09:00'), w('2026-12-15T10:00'), w('2026-12-16T10:00'), w('2026-10-01T10:00')];
  const out = weeklyCounts(list, NOW, 4);
  assert.deepEqual(out.map(x => x.count), [0, 0, 2, 1]);
  assert.equal(out[3].start.getDate(), 21);
});

test('splitCounts and setsInMonth', () => {
  const list = [w('2026-12-01T10:00', 'push', 4), w('2026-12-03T10:00', 'legs', 2), w('2026-11-03T10:00', 'pull', 5)];
  assert.deepEqual(splitCounts(list), { push: 1, pull: 1, legs: 1 });
  assert.equal(setsInMonth(list, NOW), 6);
});

test('weightGains: change from first to latest entry, biggest first, ignores unchanged', () => {
  const exercises = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  const weights = [
    { exerciseId: 'a', date: '2026-10-01', kg: 50 }, { exerciseId: 'a', date: '2026-12-01', kg: 60 },
    { exerciseId: 'b', date: '2026-10-01', kg: 20 }, { exerciseId: 'b', date: '2026-11-01', kg: 22.5 },
    { exerciseId: 'c', date: '2026-10-01', kg: 30 },
    { exerciseId: 'gone', date: '2026-10-01', kg: 1 }, { exerciseId: 'gone', date: '2026-10-02', kg: 9 },
  ];
  assert.deepEqual(weightGains(exercises, weights), [
    { id: 'a', name: 'A', from: 50, to: 60, diff: 10, pct: 20 },
    { id: 'b', name: 'B', from: 20, to: 22.5, diff: 2.5, pct: 12.5 },
  ]);
});

import { thinPoints } from '../js/logic/stats.js';

test('weightGains from 0 kg has no percentage instead of 0 %', () => {
  const g = weightGains([{ id: 'a', name: 'A' }], [
    { exerciseId: 'a', kg: 0, date: '2026-01-01' }, { exerciseId: 'a', kg: 20, date: '2026-02-01' }]);
  assert.equal(g[0].diff, 20);
  assert.equal(g[0].pct, null);
});

test('thinPoints keeps first, last and at most max points', () => {
  const list = Array.from({ length: 300 }, (_, i) => i);
  const t = thinPoints(list, 60);
  assert.ok(t.length <= 60);
  assert.equal(t[0], 0);
  assert.equal(t.at(-1), 299);
  assert.deepEqual(thinPoints([1, 2, 3], 60), [1, 2, 3]);
});
