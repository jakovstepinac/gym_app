import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startRest, restLeft, extendRest, normalizeRest, normalizeRestSecs } from '../js/logic/rest.js';

const T = 1_800_000_000_000;

test('rest is stored as an end time, so it keeps counting while the app is closed', () => {
  const r = startRest(90, T);
  assert.deepEqual(r, { endsAt: T + 90_000, total: 90 });
  const reopened = normalizeRest(JSON.parse(JSON.stringify(r)), T + 60_000);
  assert.equal(restLeft(reopened, T + 60_000), 30);
  assert.equal(restLeft(r, T + 120_000), 0);
  assert.equal(restLeft(r, T + 89_100), 1); // 0 tek kad je stvarno gotovo
});

test('+15 s extends the running rest', () => {
  assert.equal(restLeft(extendRest(startRest(90, T), 15, T + 80_000), T + 80_000), 25);
});

test('broken, very old or clock-shifted rest is dropped', () => {
  for (const bad of [null, 'x', {}, { endsAt: 'a', total: 90 }, { endsAt: T, total: 0 }]) assert.equal(normalizeRest(bad, T), null);
  assert.equal(normalizeRest(startRest(90, T), T + 90_000 + 11 * 60_000), null); // gotov prije više od 10 min
  assert.equal(normalizeRest(startRest(90, T), T - 3_600_000), null); // sat pomaknut unatrag
  assert.ok(normalizeRest(startRest(90, T), T + 95_000)); // upravo gotov: još se pokaže
});

test('rest length setting', () => {
  assert.equal(normalizeRestSecs('120'), 120);
  assert.equal(normalizeRestSecs('0'), 0); // isključeno
  assert.equal(normalizeRestSecs(null), 90);
  assert.equal(normalizeRestSecs('bla'), 90);
});
