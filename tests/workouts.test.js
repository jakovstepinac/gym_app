import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastResult, formatSets, planEntries, cleanEntries, workoutDay, formatDuration } from '../js/logic/workouts.js';

test('workoutDay: category with most logged exercises, ties go to first logged', () => {
  assert.equal(workoutDay([{ category: 'pull' }, { category: 'push' }, { category: 'push' }]), 'push');
  assert.equal(workoutDay([{ category: 'legs' }, { category: 'pull' }]), 'legs');
  assert.equal(workoutDay([]), null);
});

test('formatDuration shows mm:ss and h:mm:ss', () => {
  assert.equal(formatDuration(65_000), '1:05');
  assert.equal(formatDuration(3_725_000), '1:02:05');
  assert.equal(formatDuration(-5), '0:00');
});

test('planEntries lists every exercise of the day in screen order, without sets', () => {
  const exercises = [
    { id: 'b', name: 'B', category: 'push', group: 'Triceps', order: 5 },
    { id: 'a', name: 'A', category: 'push', group: 'Prsa', order: 1 },
    { id: 'x', name: 'X', category: 'pull', group: 'Leđa', order: 2 },
  ];
  const workouts = [{ id: 'w', date: '2026-12-01', entries: [{ exerciseId: 'a', sets: [{ reps: 8, kg: 60 }] }] }];
  const entries = planEntries(exercises, 'push', workouts);
  assert.deepEqual(entries.map(e => e.exerciseId), ['a', 'b']);
  assert.deepEqual(entries[0].sets, []);
  assert.equal(entries[0].last, '1×8 @ 60 kg');
  assert.equal(entries[1].last, null);
});

test('cleanEntries keeps only exercises with valid sets', () => {
  const out = cleanEntries([
    { exerciseId: 'a', name: 'A', sets: [{ reps: '8', kg: '62,5' }, { reps: '', kg: '60' }] },
    { exerciseId: 'b', name: 'B', sets: [] },
    { exerciseId: 'c', name: 'C', sets: [{ reps: '10', kg: '' }] },
  ]);
  assert.deepEqual(out, [
    { exerciseId: 'a', name: 'A', sets: [{ reps: 8, kg: 62.5 }] },
    { exerciseId: 'c', name: 'C', sets: [{ reps: 10, kg: null }] },
  ]);
});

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
