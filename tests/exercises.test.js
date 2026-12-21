import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName, mergeExercises, validateNewExercise, groupExercises } from '../js/logic/exercises.js';

test('groupExercises orders groups and puts own exercises last', () => {
  const merged = mergeExercises([
    { id: 'a', name: 'Pushdown', category: 'push', group: 'Triceps' },
    { id: 'b', name: 'Chest fly', category: 'push', group: 'Prsa' },
    { id: 'c', name: 'Push mašina', category: 'push', group: 'Prsa' },
  ], [{ id: 'u-1', name: 'Dips', category: 'push' }]);
  const g = groupExercises(merged, 'push');
  assert.deepEqual(g.map(x => x.group), ['Prsa', 'Triceps', 'Moje vježbe']);
  assert.deepEqual(g[0].items.map(e => e.id), ['b', 'c']); // redoslijed iz popisa, ne abecedno
});

const builtin = [{ id: 'bench-press', name: 'Bench Press', category: 'push', instructions: '', mistakes: [], animation: 'benchPress' }];

test('normalizeName', () => assert.equal(normalizeName('  Bench Press '), 'bench press'));

test('user exercise matching builtin gets animation, keeps user id', () => {
  const m = mergeExercises(builtin, [{ id: 'u-1', name: 'bench press', category: 'push' }]);
  assert.equal(m.length, 1);
  assert.equal(m[0].id, 'u-1');
  assert.equal(m[0].animation, 'benchPress');
  assert.equal(m[0].source, 'user');
});

test('user exercise without builtin has animation null', () => {
  const m = mergeExercises(builtin, [{ id: 'u-2', name: 'Kosi potisak', category: 'push' }]);
  assert.equal(m.length, 2);
  assert.equal(m.find(e => e.id === 'u-2').animation, null);
});

test('builtin-only stays builtin', () => {
  const m = mergeExercises(builtin, []);
  assert.equal(m[0].source, 'builtin');
});

test('duplicate name rejected', () => {
  const merged = mergeExercises(builtin, []);
  assert.equal(validateNewExercise({ name: 'BENCH PRESS ', category: 'push' }, merged), 'Vježba s tim imenom već postoji');
});

test('empty name rejected', () => {
  assert.equal(validateNewExercise({ name: '   ', category: 'push' }, []), 'Upiši ime vježbe');
});

test('bad category rejected', () => {
  assert.equal(validateNewExercise({ name: 'X', category: 'arms' }, []), 'Odaberi Push, Pull ili Legs');
});

test('editing same exercise keeps its own name', () => {
  const merged = mergeExercises(builtin, [{ id: 'u-1', name: 'Kosi potisak', category: 'push' }]);
  assert.equal(validateNewExercise({ name: 'kosi potisak', category: 'push' }, merged, 'u-1'), null);
});

test('normalizeName treats differently encoded č as the same letter', () => {
  assert.equal(normalizeName('Čučanj'), normalizeName('C\u030cuc\u030canj'));
});
