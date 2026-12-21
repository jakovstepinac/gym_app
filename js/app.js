import * as exercisesView from './views/exercises.js';
import * as workoutView from './views/workout.js';
import * as progressView from './views/progress.js';
import * as settingsView from './views/settings.js';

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

export async function navigate(tab) {
  if (tab === current) return;
  const from = TABS.indexOf(current), to = TABS.indexOf(tab);
  const dir = current === null ? null : (to >= from ? 'fwd' : 'back');
  current = tab;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const ind = document.querySelector('.tab-indicator');
  ind.style.opacity = to < 0 ? '0' : '1';
  if (to >= 0) ind.style.transform = `translateX(${to * 100}%)`;
  const update = async () => {
    document.querySelectorAll('.viewer, .sheet, .sheet-backdrop').forEach(e => e.remove());
    progressView.cleanup();
    title.textContent = TITLES[tab];
    window.scrollTo(0, 0);
    await VIEWS[tab].render(view);
  };
  if (dir === null) await update(); else await transition(update, dir);
}

export function setTitle(text) { title.textContent = text; }

document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.tab === current) VIEWS[current].onReselect?.(view);
  navigate(b.dataset.tab);
}));
document.getElementById('settings-btn').addEventListener('click', () => navigate('settings'));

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
