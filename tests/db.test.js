import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeIndexedDB } from './fake-idb.js';

const fake = fakeIndexedDB();
globalThis.indexedDB = fake;
const { db } = await import('../js/db.js');

const within = (p, ms = 300) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('visi')), ms))]);
const empty = { exercises: [], weights: [], workouts: [], photos: [] };

async function seed() {
  fake.fail = () => null;
  await db.replaceAll({ ...empty, weights: [{ id: 'w1', exerciseId: 'a', kg: 60, date: '2026-12-01' }], workouts: [{ id: 't1', date: '2026-12-01', entries: [] }] });
}

test('replaceAll swaps all data', async () => {
  await seed();
  await db.replaceAll({ ...empty, workouts: [{ id: 't2', date: '2026-12-02', entries: [] }] });
  assert.deepEqual((await db.getAll('workouts')).map(w => w.id), ['t2']);
  assert.equal((await db.getAll('weights')).length, 0);
});

for (const kind of ['error', 'throw', 'abort']) {
  test(`replaceAll keeps old data when a write fails (${kind})`, async () => {
    await seed();
    fake.fail = (store, v) => (store === 'workouts' && v.id === 'bad' ? kind : null);
    await assert.rejects(within(db.replaceAll({ ...empty, workouts: [{ id: 'bad', date: '2026-12-03', entries: [] }] })));
    fake.fail = () => null;
    assert.deepEqual((await db.getAll('workouts')).map(w => w.id), ['t1']);
    assert.deepEqual((await db.getAll('weights')).map(w => w.id), ['w1']);
  });
}

test('put rejects instead of hanging when the transaction aborts', async () => {
  await seed();
  fake.fail = () => 'abort';
  await assert.rejects(within(db.put('workouts', { id: 't9', date: '2026-12-09', entries: [] })));
  fake.fail = () => null;
});
