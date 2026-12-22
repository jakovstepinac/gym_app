import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePosture, daysAgo } from '../js/logic/posture.js';
import { buildBackup, parseBackup } from '../js/logic/backup.js';
import { BUILTIN_EXERCISES } from '../js/data/builtin-exercises.js';
import { groupExercises, CATEGORIES } from '../js/logic/exercises.js';

test('posture log keeps only valid days', () => {
  assert.deepEqual(normalizePosture({ a: '2026-12-22', b: 5, c: 'x', d: '2026-99-99' }), { a: '2026-12-22' });
  assert.deepEqual(normalizePosture(null), {});
  assert.deepEqual(normalizePosture([1]), {});
});
test('days ago', () => {
  assert.equal(daysAgo('2026-12-22', '2026-12-22'), 'danas');
  assert.equal(daysAgo('2026-12-21', '2026-12-22'), 'jučer');
  assert.equal(daysAgo('2026-11-30', '2026-12-02'), 'prije 2 d');
});
test('posture survives a backup and old backups still load', () => {
  const base = { exercises: [], weights: [], workouts: [], photos: [] };
  assert.deepEqual(parseBackup(buildBackup({ ...base, posture: { x: '2026-12-22' } })).data.posture, { x: '2026-12-22' });
  assert.equal(parseBackup(buildBackup(base)).data.posture, null);
});
test('home exercises are not in any gym day; face pull stays in pull', () => {
  const gym = CATEGORIES.flatMap(c => groupExercises(BUILTIN_EXERCISES, c).flatMap(g => g.items.map(e => e.id)));
  const home = groupExercises(BUILTIN_EXERCISES, 'home').flatMap(g => g.items.map(e => e.id));
  assert.equal(home.length, 10);
  assert.ok(home.every(id => !gym.includes(id)));
  assert.ok(gym.includes('face-pull'));
});
