import * as exercisesView from './views/exercises.js';
import * as workoutView from './views/workout.js';
import * as progressView from './views/progress.js';
import * as settingsView from './views/settings.js';
import { closeAllSheets } from './views/sheet.js';
import { openScreen, closeAllScreens, isScreenOpen, screenHead } from './views/screen.js';
import { toast } from './views/dialog.js';
import { resumeTimer } from './views/daily.js';
import { backStack } from './back.js';
import { haptic, reducedMotion } from './motion.js';

const TABS = ['exercises', 'workout', 'progress'];
const TITLES = { exercises: 'Vježbe', workout: 'Trening', progress: 'Progress' };
const VIEWS = { exercises: exercisesView, workout: workoutView, progress: progressView };

const pager = document.getElementById('pager');
const track = pager.querySelector('.track');
const panes = Object.fromEntries(TABS.map(t => [t, pager.querySelector(`.pane[data-pane="${t}"]`)]));
const titleEl = document.getElementById('title');
const indicator = document.querySelector('.tab-indicator');
const EASE = 'cubic-bezier(.22, 1, .36, 1)';

let index = 0;
let tabRelease = null; // Trening/Progress: back vraća na Vježbe, tek onda izlazi iz aplikacije

// ---------- crtanje ----------
const rendered = new Set();
async function renderPane(tab) {
  const pane = panes[tab];
  const top = pane.scrollTop;
  try {
    await VIEWS[tab].render(pane);
    pane.scrollTop = top; // osvježavanje ne vraća na vrh
  } catch (e) {
    // greška u jednom tabu ne smije ostaviti prazne ostale
    console.error(e);
    pane.innerHTML = '<div class="empty-state glass"><strong>Ovaj dio se nije mogao učitati</strong>Pokušaj ponovno otvoriti aplikaciju.</div>';
  }
  if (!rendered.has(tab)) {
    rendered.add(tab);
    // nakon ulaznih animacija: daljnja osvježavanja bez animacija (bez treperenja)
    setTimeout(() => pane.classList.add('settled'), 1400);
  }
}
/** Osvježi tab (npr. nakon završenog treninga). */
export function refresh(tab) { if (rendered.has(tab)) renderPane(tab); }

// ---------- položaj trake ----------
function placeTrack(dragPx = 0, animate = false) {
  track.style.transition = animate && !reducedMotion() ? `transform .42s ${EASE}` : 'none';
  track.style.transform = `translate3d(calc(${-index * 100 / 3}% + ${dragPx}px), 0, 0)`;
}
function placeIndicator(pos, animate = true) {
  indicator.style.transition = animate ? '' : 'none';
  indicator.style.transform = `translateX(${pos * 100}%)`;
}
function setTitle(text) {
  const spans = [...titleEl.querySelectorAll('span')];
  const old = spans.pop(); // najnoviji; stariji koji još nestaju idu odmah
  spans.forEach(s => s.remove());
  if (old?.textContent === text) return;
  const span = document.createElement('span');
  span.textContent = text;
  titleEl.append(span);
  if (old && !reducedMotion()) {
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 180, fill: 'forwards' })
      .finished.then(() => old.remove(), () => old.remove());
    span.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
  } else old?.remove();
}

// ---------- navigacija ----------
export function navigate(tab, { fromBack = false } = {}) {
  closeAllSheets();
  if (isScreenOpen()) closeAllScreens();
  const to = TABS.indexOf(tab);
  const changed = to !== index;
  index = to;

  if (tab === 'exercises') { if (!fromBack) tabRelease?.(); tabRelease = null; }
  else if (!tabRelease) tabRelease = backStack.push(() => { tabRelease = null; navigate('exercises', { fromBack: true }); });

  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  placeIndicator(to);
  placeTrack(0, true);
  setTitle(TITLES[tab]);
  if (changed) {
    haptic();
    if (tab !== 'exercises') refresh(tab); // svježi podaci (npr. statistika) – bez animacija
  }
}

document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  const tab = b.dataset.tab;
  if (TABS[index] === tab && !isScreenOpen()) panes[tab].scrollTo({ top: 0, behavior: 'smooth' }); // ponovni dodir = na vrh
  navigate(tab);
}));

// ---------- postavke (ekran zdesna) ----------
document.getElementById('settings-btn').addEventListener('click', () => {
  if (isScreenOpen()) return;
  const s = openScreen();
  s.el.innerHTML = screenHead('Postavke') + '<div class="screen-body"></div>';
  s.el.querySelector('[data-back]').addEventListener('click', s.close);
  settingsView.render(s.el.querySelector('.screen-body'));
  s.onClose(() => { refresh('workout'); refresh('progress'); exercisesView.refreshGrid(); });
});

// ---------- swipe lijevo/desno između tabova ----------
let drag = null;
const canSwipe = target =>
  !isScreenOpen() && !document.querySelector('.sheet, .viewer, .dialog-wrap') &&
  !target.closest('input, textarea, .no-swipe');

pager.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (!canSwipe(e.target)) return;
  drag = { x0: e.clientX, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, axis: null, id: e.pointerId };
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 10) return;
    drag.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    if (drag.axis === 'y') { drag = null; return; }
    drag.x += Math.sign(dx) * 10; // bez skoka na početku
  }
  const raw = e.clientX - drag.x;
  const hasNext = raw < 0 ? index < TABS.length - 1 : index > 0;
  drag.dx = hasNext ? raw : raw * 0.3; // otpor na rubovima
  placeTrack(drag.dx);
  placeIndicator(index - Math.max(-1, Math.min(1, drag.dx / pager.clientWidth)), false);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { dx, axis, t } = drag;
  drag = null;
  if (axis !== 'x') return;
  suppressClick();
  const v = Math.abs(dx) / Math.max(1, performance.now() - t);
  const target = dx < 0 ? TABS[index + 1] : TABS[index - 1];
  if (target && (Math.abs(dx) > pager.clientWidth * 0.22 || (v > 0.4 && Math.abs(dx) > 30))) navigate(target);
  else { placeTrack(0, true); placeIndicator(index); }
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', e => {
  // potez s ruba ekrana je Androidov "natrag" – ne smije usput promijeniti i tab
  const fromEdge = drag && (drag.x0 < 32 || drag.x0 > innerWidth - 32);
  if (drag?.axis !== 'x') { drag = null; return; }
  if (fromEdge) { drag = null; placeTrack(0, true); placeIndicator(index); } else endDrag(e);
});
function suppressClick() {
  const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 60);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.querySelector(':is(.sheet, .screen, .viewer, .dialog-wrap):not(.closing)')) history.back();
});

// Novi dan dok je aplikacija otvorena u pozadini: osvježi streak i statistiku.
let shownDay = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || new Date().toDateString() === shownDay) return;
  shownDay = new Date().toDateString();
  refresh('workout'); refresh('progress');
});

// Neuspjelo spremanje (npr. puna memorija) ne smije proći tiho.
window.addEventListener('unhandledrejection', () => toast('Nešto nije uspjelo – promjena možda nije spremljena'));

// Bez izbornika "kopiraj/spremi sliku" na dugi pritisak (osim u poljima za unos).
document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });

// ---------- start ----------
placeTrack();
placeIndicator(0, false);
document.querySelector('.tab[data-tab="exercises"]').classList.add('active');
exercisesView.seedStartingWeights().catch(() => {}).finally(async () => {
  await renderPane('exercises');
  // ostali tabovi odmah iza, da swipe uvijek pokaže gotov sadržaj
  await renderPane('workout');
  await renderPane('progress');
  resumeTimer(); // štoperica koja je tekla prije zatvaranja
});

// Traži trajnu pohranu da preglednik ne obriše podatke kad ponestane mjesta.
navigator.storage?.persist?.();

// ---------- offline rad i ažuriranja ----------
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
    // aplikacija zna danima stajati otvorena u pozadini: provjeri novu verziju kad se vrati na ekran
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < 3600e3) return;
      checked = Date.now();
      reg.update().catch(() => {});
    });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
      });
    });
  }).catch(() => {}); // bez toga aplikacija i dalje radi
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller; // prvo otvaranje: nema čega osvježiti
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
}
