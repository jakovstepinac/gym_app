// Traka odmora između serija: odbrojavanje, +15 s, preskoči. Vidi logic/rest.js za preživljavanje zatvaranja.
import { startRest, restLeft, extendRest, normalizeRest, normalizeRestSecs } from '../logic/rest.js';
import { formatSeconds } from '../logic/daily.js';
import { haptic } from '../motion.js';
import { primeSound, ping, schedulePing, cancelPing, pingStarted, darkRest } from '../sound.js';

const KEY = 'rest', SECS_KEY = 'restSecs';
let rest = null, bar = null, tick = null, lock = null, announced = false, pinged = false;
let veil = null, touched = 0; // veil = crni zastor; pali se nakon 8 s bez dodira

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
  hideVeil();
  if (!bar) return;
  const old = bar;
  bar = null;
  old.classList.add('closing');
  setTimeout(() => old.remove(), 250);
}

function show(next) {
  rest = next;
  announced = pinged = false;
  touched = Date.now();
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

/** Ton se zakaže unaprijed, a ekran ostaje budan do kraja odmora. */
function alarm(mine) {
  schedulePing((mine.endsAt - Date.now()) / 1000, { awake: darkRest() });
  keepScreenOn();
}

const typing = () => !!document.activeElement?.matches('input, textarea');
function paintVeil(left) {
  const on = (veil || left > 2) && darkRest() && !typing() && document.visibilityState === 'visible' && Date.now() - touched > 8000; // kad jednom stoji, ostaje i za "Kreni!"
  if (!on) { hideVeil(); return; }
  if (!veil) {
    veil = document.createElement('button');
    veil.className = 'rest-veil';
    veil.setAttribute('aria-label', 'Vrati ekran');
    veil.addEventListener('click', () => { touched = Date.now(); hideVeil(); });
    document.body.append(veil);
  }
  // minute iznad sekundi: brojke preko cijele širine, da se vide s poda
  const min = Math.floor(left / 60);
  veil.classList.toggle('over', !left);
  veil.innerHTML = !left ? '<span>Kreni!</span>' : min ? `<span>${min}</span><span>${String(left % 60).padStart(2, '0')}</span>` : `<span>${left}</span>`;
}
function hideVeil() { veil?.remove(); veil = null; }
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, e => { if (e.target !== veil) touched = Date.now(); }, true);

function paint() {
  if (!rest) return;
  if (!normalizeRest(rest)) { stopRest(); return; } // istekao davno
  const left = restLeft(rest);
  paintVeil(left);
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
    if (!rest || announced || lock) { got.release().catch(() => {}); return; }
    lock = got;
    got.addEventListener('release', () => { if (lock === got) lock = null; });
  } catch {} // npr. štednja baterije
}
function releaseScreen() { lock?.release().catch(() => {}); lock = null; }

document.addEventListener('visibilitychange', () => {
  if (!rest || document.visibilityState !== 'visible') return;
  paint();
  if (rest && !announced) keepScreenOn();
});
