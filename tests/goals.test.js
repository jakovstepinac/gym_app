import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGoal, suggestKg, fillSuggested, normalizeMeta } from '../js/logic/goals.js';
const s = (reps, kg) => ({ reps, kg });
const goal = { sets: 3, reps: 10 };

test('goal input: both empty = no goal, one empty or out of range = invalid', () => {
  assert.equal(parseGoal('', ' '), null);
  assert.deepEqual(parseGoal('3', '10'), goal);
  for (const [a, b] of [['3', ''], ['', '10'], ['0', '10'], ['3', '8-10'], ['11', '10']]) assert.equal(parseGoal(a, b), undefined);
});

test('heavier weight is suggested only when every goal set was reached at the working weight', () => {
  assert.equal(suggestKg([s(10, 60), s(11, 60), s(10, 60)], goal), 62.5);
  assert.equal(suggestKg([s(12, 40), s(10, 60), s(10, 60), s(10, 60)], goal), 62.5); // zagrijavanje ne smeta
  assert.equal(suggestKg([s(10, 60), s(10, 60), s(9, 60)], goal), null);
  assert.equal(suggestKg([s(10, 60), s(10, 60)], goal), null);
  assert.equal(suggestKg([s(10, null), s(10, null), s(10, null)], goal), null); // bez kilaže
  assert.equal(suggestKg([s(10, 60)], null), null);
  const one = { sets: 1, reps: 10 };
  assert.deepEqual([suggestKg([s(10, 16)], one, 2), suggestKg([s(10, 7.5)], one, 2)], [18, 8]); // bučice
});

test('suggested fill raises only the working sets', () => {
  assert.deepEqual(fillSuggested([s(12, 40), s(11, 60)], { sets: 1, reps: 10 }, 62.5),
    [{ reps: '12', kg: '40', planned: true }, { reps: '10', kg: '62,5', planned: true }]);
});

test('stored notes and goals are cleaned', () => {
  assert.deepEqual(normalizeMeta({ a: { note: ' sjedalo 4 ', goal }, b: { note: 5, goal: { sets: 0, reps: 3 } }, c: null, d: { note: 'x'.repeat(500) } }),
    { a: { note: 'sjedalo 4', goal }, d: { note: 'x'.repeat(200), goal: null } });
  assert.deepEqual(normalizeMeta('x'), {});
});
