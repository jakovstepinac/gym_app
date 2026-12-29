import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupExercises, stackVariants, mergeExercises, CATEGORIES } from '../js/logic/exercises.js';
import { BUILTIN_EXERCISES as B } from '../js/data/builtin-exercises.js';

const cards = (user = []) => CATEGORIES.flatMap(c => stackVariants(groupExercises(mergeExercises(B, user), c)).flatMap(g => g.items));

test('33 gym exercises become 20 cards and none is lost', () => {
  const all = cards(), flat = all.flatMap(x => x.variants ?? [x]);
  assert.equal(all.length, 20);
  assert.deepEqual(flat.map(e => e.id).sort(), B.filter(e => e.category !== 'home').map(e => e.id).sort());
  assert.equal(new Set(all.map(x => x.id)).size, 20);
  assert.ok(all.filter(x => x.variants).every(x => x.variants.length > 1 && x.animation));
});

test('own exercise replaces a built-in inside the stack; moved to another day it stands alone', () => {
  const chest = cards([{ id: 'u-1', name: 'Bench (bučice)', category: 'push' }]).find(x => x.name === 'Potisak za prsa');
  assert.deepEqual(chest.variants.map(e => e.id), ['push-masina', 'u-1']);
  const moved = cards([{ id: 'u-1', name: 'Bench (bučice)', category: 'legs' }]);
  assert.ok(moved.some(x => x.id === 'push-masina') && moved.some(x => x.id === 'u-1'));
});
