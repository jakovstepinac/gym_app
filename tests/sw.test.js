import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadSw(existingKeys = []) {
  const handlers = {};
  const added = [];
  const deleted = [];
  const ctx = {
    Request: class { constructor(url, opts = {}) { this.url = url; this.cache = opts.cache ?? 'default'; } },
    caches: {
      open: async () => ({ addAll: async list => { added.push(...list); } }),
      keys: async () => existingKeys,
      delete: async k => { deleted.push(k); return true; },
    },
    self: { addEventListener: (t, fn) => { handlers[t] = fn; }, clients: { claim: async () => {} }, skipWaiting() {} },
  };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), ctx);
  const fire = async type => { let p; handlers[type]({ waitUntil: x => { p = x; } }); await p; };
  return { fire, added, deleted, version: vm.runInNewContext('CACHE_VERSION', ctx) };
}

test('install bypasses the HTTP cache so a new version never stores old files', async () => {
  const sw = loadSw();
  await sw.fire('install');
  assert.ok(sw.added.length > 10);
  for (const r of sw.added) assert.equal(r.cache, 'reload', String(r.url ?? r));
});

test('activate deletes only old gym caches', async () => {
  const sw = loadSw(['gym-v1', 'other-app', 'workbox-precache']);
  const sw2 = loadSw(['gym-v1', 'other-app', sw.version]);
  await sw2.fire('activate');
  assert.deepEqual(sw2.deleted, ['gym-v1']);
});
