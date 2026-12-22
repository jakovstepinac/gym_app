import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastResult, formatSets, planEntries, cleanEntries, workoutDay, formatDuration, fillFromLast, countDone, countPlanned } from '../js/logic/workouts.js';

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

import { parseReps, setProblem, invalidSets } from '../js/logic/workouts.js';

test('parseReps', () => {
  assert.equal(parseReps('8'), 8);
  assert.equal(parseReps(' 12 '), 12);
  assert.equal(parseReps('8-10'), null);
  assert.equal(parseReps('8.7'), null);
  assert.equal(parseReps('0'), null);
  assert.equal(parseReps('9999'), null);
  assert.equal(parseReps(''), null);
});

test('setProblem marks what cannot be saved', () => {
  assert.equal(setProblem({ reps: '8', kg: '60' }), null);
  assert.equal(setProblem({ reps: '', kg: '60' }), null); // još neupisana serija (unaprijed upisana kilaža)
  assert.equal(setProblem({ reps: '', kg: '' }), null);
  assert.equal(setProblem({ reps: '8-10', kg: '60' }), 'reps');
  assert.equal(setProblem({ reps: '8', kg: '-5' }), 'kg');
  assert.equal(setProblem({ reps: '8', kg: '60kg' }), null);
  assert.equal(setProblem({ reps: '8', kg: '' }), null);
  assert.equal(invalidSets([{ name: 'A', sets: [{ reps: '8', kg: '60' }, { reps: '8', kg: 'puno' }] }]), 1);
});

test('cleanEntries uses the same rules (no silent loss)', () => {
  const out = cleanEntries([{ exerciseId: 'a', name: 'A', sets: [{ reps: '8', kg: '60,' }, { reps: '10', kg: '60 kg' }] }]);
  assert.deepEqual(out[0].sets, [{ reps: 8, kg: 60 }, { reps: 10, kg: 60 }]);
});

import { plural } from '../js/logic/workouts.js';

test('plural follows Croatian rules', () => {
  const v = n => `${n} ${plural(n, 'vježba', 'vježbe', 'vježbi')}`;
  assert.deepEqual([1, 2, 4, 5, 11, 12, 21, 22, 25, 101, 112].map(v),
    ['1 vježba', '2 vježbe', '4 vježbe', '5 vježbi', '11 vježbi', '12 vježbi', '21 vježba', '22 vježbe', '25 vježbi', '101 vježba', '112 vježbi']);
  const s = n => plural(n, 'serija', 'serije', 'serija');
  assert.deepEqual([22, 23, 24, 14].map(s), ['serije', 'serije', 'serije', 'serija']);
});

test('kg shown with a decimal comma', () => {
  assert.equal(formatSets([{ reps: 8, kg: 7.5 }]), '1×8 @ 7,5 kg');
});

test('sets filled from last time count only after they are ticked', () => {
  const filled = fillFromLast([{ reps: 10, kg: 62.5 }, { reps: 8, kg: null }]);
  assert.deepEqual(filled, [{ reps: '10', kg: '62,5', planned: true }, { reps: '8', kg: '', planned: true }]);
  assert.equal(countDone(filled), 0);
  assert.equal(countPlanned([{ exerciseId: 'a', sets: filled }]), 2);
  const e = { exerciseId: 'a', name: 'A', sets: [{ ...filled[0], planned: false }, filled[1]] };
  assert.equal(countDone(e.sets), 1);
  assert.deepEqual(cleanEntries([e])[0].sets, [{ reps: 10, kg: 62.5 }]);
  assert.equal(invalidSets([{ exerciseId: 'a', sets: [{ reps: '8-10', kg: '', planned: true }] }]), 0);
});
