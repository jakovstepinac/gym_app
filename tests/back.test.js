import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackStack } from '../js/back.js';

function fakeHistory() {
  const h = { length: 1, listener: null, pushes: 0, backs: 0 };
  h.pushState = () => { h.pushes++; h.length++; };
  h.back = () => { h.backs++; h.length--; queueMicrotask(() => h.listener()); };
  return h;
}
const tick = () => new Promise(r => setTimeout(r, 0));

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
  assert.equal(h.backs, 1);
  assert.equal(bs.size(), 1);
  h.back(); await tick();
  assert.deepEqual(closed, ['detail']);
});

test('release twice is harmless', async () => {
  const h = fakeHistory();
  const bs = createBackStack(h, fn => { h.listener = fn; });
  const release = bs.push(() => {});
  release(); release(); await tick();
  assert.equal(h.backs, 1);
});
