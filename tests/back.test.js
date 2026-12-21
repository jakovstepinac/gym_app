import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackStack } from '../js/back.js';

function fakeHistory() {
  const h = { length: 1, listener: null, gos: [] };
  h.pushState = () => { h.length++; };
  h.go = n => { h.gos.push(n); h.length += n; setTimeout(() => h.listener(), 0); };
  h.back = () => h.go(-1);
  return h;
}
const tick = () => new Promise(r => setTimeout(r, 5));

test('system back closes the top screen only', async () => {
  const h = fakeHistory();
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const closed = [];
  bs.push(() => closed.push('detail'));
  bs.push(() => closed.push('sheet'));
  h.back(); await tick();
  assert.deepEqual(closed, ['sheet']);
  h.back(); await tick();
  assert.deepEqual(closed, ['sheet', 'detail']);
  assert.equal(bs.size(), 0);
});

test('closing from the UI removes the history entry without calling onBack', async () => {
  const h = fakeHistory();
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const closed = [];
  bs.push(() => closed.push('detail'));
  const release = bs.push(() => closed.push('sheet'));
  release(); await tick();
  assert.deepEqual(closed, []);
  assert.deepEqual(h.gos, [-1]);
  assert.equal(bs.size(), 1);
  h.back(); await tick();
  assert.deepEqual(closed, ['detail']);
});

test('several releases at once become one history jump', async () => {
  const h = fakeHistory();
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const closed = [];
  bs.push(() => closed.push('tab'));
  const r1 = bs.push(() => closed.push('settings'));
  const r2 = bs.push(() => closed.push('sheet'));
  r2(); r1(); await tick();
  assert.deepEqual(h.gos, [-2]);
  assert.deepEqual(closed, []);
  h.back(); await tick();
  assert.deepEqual(closed, ['tab']);
});

test('opening a screen right after closing one reuses the history entry', async () => {
  const h = fakeHistory();
  let replaced = 0;
  h.replaceState = () => { replaced++; };
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const closed = [];
  const r = bs.push(() => closed.push('settings'));
  r();
  bs.push(() => closed.push('progress'));
  await tick();
  assert.deepEqual(h.gos, []);
  assert.equal(replaced, 1);
  h.back(); await tick();
  assert.deepEqual(closed, ['progress']);
});

test('release twice is harmless', async () => {
  const h = fakeHistory();
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const release = bs.push(() => {});
  release(); release(); await tick();
  assert.deepEqual(h.gos, [-1]);
});
