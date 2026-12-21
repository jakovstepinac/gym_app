import * as exercisesView from './views/exercises.js';
import * as workoutView from './views/workout.js';
import * as progressView from './views/progress.js';
import * as settingsView from './views/settings.js';
import { dropDetail, isDetailOpen } from './views/exercise-detail.js';
import { closeAllSheets } from './views/sheet.js';
import { backStack } from './back.js';
import { slideSwap, springBack, haptic } from './motion.js';

const view = document.getElementById('view');
const title = document.getElementById('title');
const TABS = ['exercises', 'workout', 'progress'];
const TITLES = { exercises: 'Vježbe', workout: 'Trening', progress: 'Progress', settings: 'Postavke' };
let current = null;

const VIEWS = { exercises: exercisesView, workout: workoutView, progress: progressView, settings: settingsView };

/** Zamijeni sadržaj ekrana s animacijom. dir: 'fwd' | 'back' | null */
export async function transition(update, dir = null) {
  document.documentElement.dataset.dir = dir ?? '';
  if (!document.startViewTransition) { await update(); return; }
  const t = document.startViewTransition(update);
  t.ready.catch(() => {}); // npr. skrivena kartica – sadržaj se ipak promijeni, samo bez animacije
  await t.updateCallbackDone.catch(() => {});
  await t.finished.catch(() => {});
}

const indicator = document.querySelector('.tab-indicator');
function moveIndicator(pos, animate = true) {
  indicator.style.transition = animate ? '' : 'none';
  indicator.style.opacity = pos < 0 ? '0' : '1';
  if (pos >= 0) indicator.style.transform = `translateX(${pos * 100}%)`;
}

// Tabovi Trening/Progress: back gumb vraća na Vježbe, tek onda izlazi iz aplikacije.
let tabRelease = null;
let settingsRelease = null, returnTo = 'exercises';
const scrollPos = {};
let busy = false;

/** opts.fromBack: pozvano back gumbom; opts.dragged: koliko je prst već povukao sadržaj (px). */
let pending = null;
export async function navigate(tab, opts = {}) {
  // Tijekom prijelaza zapamti zadnji zahtjev (npr. back usred animacije) i izvrši ga poslije.
  if (busy) { pending = [tab, opts]; return; }
  const { fromBack = false, dragged = 0 } = opts;
  if (tab === current) return;
  busy = true;
  const prev = current;
  const from = TABS.indexOf(current), to = TABS.indexOf(tab);
  const first = current === null;
  const dir = from === -1 ? 1 : (to === -1 ? 1 : Math.sign(to - from) || 1);
  current = tab;

  if (!first && !isDetailOpen()) scrollPos[TABS.includes(prev) ? prev : '_'] = window.scrollY;
  dropDetail();
  workoutView.cleanup();
  closeAllSheets();
  progressView.cleanup();

  // Postavke: back vraća na tab s kojeg si došao.
  if (prev === 'settings') { if (!fromBack) settingsRelease?.(); settingsRelease = null; }
  if (tab === 'settings') {
    returnTo = TABS.includes(prev) ? prev : 'exercises';
    settingsRelease = backStack.push(() => { settingsRelease = null; navigate(returnTo, { fromBack: true }); });
  } else if (tab === 'exercises') {
    if (!fromBack) tabRelease?.();
    tabRelease = null;
  } else if (!tabRelease) {
    tabRelease = backStack.push(() => { tabRelease = null; navigate('exercises', { fromBack: true }); });
  }

  document.body.dataset.tab = tab;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  moveIndicator(to);
  if (!first) haptic();
  const update = async () => {
    title.textContent = TITLES[tab];
    window.scrollTo(0, 0);
    await VIEWS[tab].render(view);
    // native aplikacije pamte dokle si skrolao na svakom tabu
    if (scrollPos[tab]) window.scrollTo(0, scrollPos[tab]);
  };
  try {
    if (first) await update(); else await slideSwap(view, dir, update, dragged);
  } finally {
    busy = false;
    if (pending) { const [t, o] = pending; pending = null; navigate(t, o); }
  }
}

export function setTitle(text) { title.textContent = text; }

document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.tab === current && isDetailOpen()) { navigateHome(); return; }
  navigate(b.dataset.tab);
}));
// Bez izbornika "kopiraj/spremi sliku" na dugi pritisak (osim u poljima za unos).
document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });

// U Postavkama isti gumb postaje "natrag".
document.getElementById('settings-btn').addEventListener('click', () => {
  if (current === 'settings') navigate(returnTo);
  else navigate('settings');
});

/** Ponovni dodir taba Vježbe dok je otvorena vježba – natrag na mrežu. */
function navigateHome() {
  dropDetail();
  current = null;
  navigate('exercises');
}

// --- swipe lijevo/desno između tabova ---
let drag = null;
const canSwipe = target =>
  TABS.includes(current) && !busy && !isDetailOpen() &&
  !document.querySelector('.sheet, .viewer') &&
  !target.closest('input, textarea, .no-swipe');

view.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (!canSwipe(e.target)) return;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, axis: null, id: e.pointerId };
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 10) return;
    drag.axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
    if (drag.axis === 'y') { drag = null; return; }
  }
  const i = TABS.indexOf(current);
  const hasNext = dx < 0 ? i < TABS.length - 1 : i > 0;
  drag.dx = hasNext ? dx : dx * 0.25; // otpor na rubovima
  view.style.transform = `translateX(${drag.dx}px)`;
  moveIndicator(i - Math.max(-1, Math.min(1, drag.dx / view.clientWidth)), false);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { dx, axis, t } = drag;
  drag = null;
  if (axis !== 'x') return;
  suppressClick();
  const i = TABS.indexOf(current);
  const v = Math.abs(dx) / (performance.now() - t);
  const target = dx < 0 ? TABS[i + 1] : TABS[i - 1];
  if (target && (Math.abs(dx) > view.clientWidth * 0.25 || (v > 0.45 && Math.abs(dx) > 40))) {
    navigate(target, { dragged: dx });
  } else {
    springBack(view, dx);
    moveIndicator(i);
  }
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', e => { if (drag && drag.axis === 'x') endDrag(e); else drag = null; });
function suppressClick() {
  const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 50);
}

exercisesView.seedStartingWeights().catch(() => {}).finally(() => navigate('exercises'));

// Traži trajnu pohranu da preglednik ne obriše podatke kad ponestane mjesta.
navigator.storage?.persist?.();

// --- offline rad i ažuriranja ---
function showUpdate(worker) {
  if (document.querySelector('.update-toast')) return;
  const t = document.createElement('button');
  t.className = 'update-toast glass press';
  t.textContent = 'Nova verzija – dodirni za osvježavanje';
  t.addEventListener('click', () => worker.postMessage('skipWaiting'));
  document.body.append(t);
}

// Na lokalnom serveru SW je isključen (da se izmjene odmah vide), osim s ?sw u adresi.
const isDev = ['127.0.0.1', 'localhost'].includes(location.hostname) && !new URLSearchParams(location.search).has('sw');
if ('serviceWorker' in navigator && !isDev) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
      });
    });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
}
