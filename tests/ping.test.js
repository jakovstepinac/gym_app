import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pingWav, RATE } from '../js/logic/ping.js';

test('ping track is a valid WAV that is silent until the rest ends', () => {
  const buf = pingWav(3), v = new DataView(buf), pcm = new Int16Array(buf, 44);
  assert.equal(String.fromCharCode(...new Uint8Array(buf, 0, 4)), 'RIFF');
  assert.equal(v.getUint32(40, true), pcm.length * 2);
  assert.equal(v.getUint32(24, true), RATE);
  const loud = pcm.findIndex(x => Math.abs(x) > 1000);
  assert.ok(Math.abs(loud / RATE - 3) < 0.02, `tone starts at ${loud / RATE}`);
  assert.ok(pcm.length / RATE < 4.5);
});
