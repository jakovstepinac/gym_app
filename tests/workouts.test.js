import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastResult, formatSets } from '../js/logic/workouts.js';

test('formatSets', () => {
  assert.equal(formatSets([{ reps: 8, kg: 60 }, { reps: 8, kg: 60 }, { reps: 8, kg: 60 }]), '3×8 @ 60 kg');
  assert.equal(formatSets([{ reps: 8, kg: 60 }, { reps: 6, kg: 65 }]), '8 @ 60 kg, 6 @ 65 kg');
  assert.equal(formatSets([{ reps: 10, kg: null }]), '1×10');
  assert.equal(formatSets([]), '');
});

test('lastResult', () => {
  assert.equal(lastResult([], 'x'), null);
  const ws = [
    { id: 'a', date: '2026-12-01T10:00:00Z', entries: [{ exerciseId: 'x', sets: [{ reps: 5, kg: 50 }] }] },
    { id: 'b', date: '2026-12-10T10:00:00Z', entries: [{ exerciseId: 'x', sets: [{ reps: 8, kg: 60 }] }] },
    { id: 'c', date: '2026-12-15T10:00:00Z', entries: [{ exerciseId: 'y', sets: [{ reps: 1, kg: 1 }] }] },
  ];
  assert.deepEqual(lastResult(ws, 'x'), { date: '2026-12-10T10:00:00Z', sets: [{ reps: 8, kg: 60 }] });
});

test('lastResult skips entries with no sets', () => {
  const ws = [
    { id: 'a', date: '2026-12-01T10:00:00Z', entries: [{ exerciseId: 'x', sets: [{ reps: 5, kg: 50 }] }] },
    { id: 'b', date: '2026-12-10T10:00:00Z', entries: [{ exerciseId: 'x', sets: [] }] },
  ];
  assert.equal(lastResult(ws, 'x').date, '2026-12-01T10:00:00Z');
});
