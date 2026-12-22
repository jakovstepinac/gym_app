// Traka odmora između serija: odbrojavanje, +15 s, preskoči. Vidi logic/rest.js za preživljavanje zatvaranja.
import { startRest, restLeft, extendRest, normalizeRest, normalizeRestSecs } from '../logic/rest.js';
import { formatSeconds } from '../logic/daily.js';
import { haptic } from '../motion.js';
import { primeSound, ping, schedulePing, cancelPing, pingStarted, screenOffPing } from '../sound.js';

const KEY = 'rest', SECS_KEY = 'restSecs';
let rest = null, bar = null, tick = null, lock = null, announced = false, pinged = false, dark = false; // dark = ekran se smije ugasiti

export const restSecs = () => normalizeRestSecs(localStorage.getItem(SECS_KEY));
export const setRestSecs = n => localStorage.setItem(SECS_KEY, String(n));

export function beginRest() {
  const secs = restSecs();
  if (!secs) return;
  primeSound();
  show(startRest(secs));
}

/** Nastavi odmor koji je tekao prije zatvaranja aplikacije. */
export function resumeRest() {
  if (rest) return;
  let saved = null;
  try { saved = normalizeRest(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch {}
  if (saved) show(saved); else localStorage.removeItem(KEY);
}

export function stopRest() {
  clearInterval(tick);
  tick = rest = null;
  localStorage.removeItem(KEY);
  releaseScreen();
  cancelPing();
  if (!bar) return;
  const old = bar;
  bar = null;
  old.classList.add('closing');
  setTimeout(() => old.remove(), 250);
}

function show(next) {
  rest = next;
  announced = pinged = dark = false;
  localStorage.setItem(KEY, JSON.stringify(rest));
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'rest-bar glass';
    bar.innerHTML = `
      <div class="rest-text"><small data-label></small><strong data-left role="timer"></strong></div>
      <button class="rest-btn press" data-more>+15 s</button>
      <button class="rest-btn press" data-skip>Preskoči</button>
      <i data-fill></i>`;
    bar.querySelector('[data-more]').addEventListener('click', () => { haptic(); show(extendRest(rest, 15)); });
    bar.querySelector('[data-skip]').addEventListener('click', () => { haptic(); stopRest(); });
    document.body.append(bar);
  }
  clearInterval(tick);
  tick = setInterval(paint, 250);
  paint();
  if (rest && restLeft(rest)) alarm(rest);
}

/** Ton se zakaže unaprijed. Uz ping s ugašenim ekranom ekran se ne drži upaljen; ako zvuk ne krene, drži se. */
async function alarm(mine) {
  const awake = screenOffPing();
  const ok = await schedulePing((mine.endsAt - Date.now()) / 1000, { awake });
  if (rest !== mine) return;
  dark = ok && awake;
  if (dark) releaseScreen(); else keepScreenOn();
}

function paint() {
  if (!rest) return;
  if (!normalizeRest(rest)) { stopRest(); return; } // istekao davno
  const left = restLeft(rest);
  bar.classList.toggle('over', !left);
  bar.querySelector('[data-label]').textContent = left ? 'Odmor' : 'Odmor gotov';
  bar.querySelector('[data-left]').textContent = left ? formatSeconds(left) : 'Kreni!';
  bar.querySelector('[data-fill]').style.transform = `scaleX(${Math.min(1, left / rest.total)})`;
  if (!left && !pinged) {
    pinged = true;
    if (!pingStarted()) { if (Date.now() - rest.endsAt < 5000) ping(); else cancelPing(); } // zakasnjeli ton samo zbunjuje
  }
  // vibracija radi samo dok je aplikacija na ekranu; inače se javi čim se vratiš
  if (left || announced || document.visibilityState !== 'visible') return;
  announced = true;
  releaseScreen();
  haptic([250, 120, 250, 120, 250]);
  const ended = rest;
  setTimeout(() => { if (rest === ended) stopRest(); }, 5000);
}

async function keepScreenOn() {
  if (lock || document.visibilityState !== 'visible') return;
  try {
    const got = await navigator.wakeLock?.request('screen');
    if (!got) return;
    if (!rest || announced || lock || dark) { got.release().catch(() => {}); return; }
    lock = got;
    got.addEventListener('release', () => { if (lock === got) lock = null; });
  } catch {} // npr. štednja baterije
}
function releaseScreen() { lock?.release().catch(() => {}); lock = null; }

document.addEventListener('visibilitychange', () => {
  if (!rest || document.visibilityState !== 'visible') return;
  paint();
  if (rest && !announced && !dark) keepScreenOn();
});
