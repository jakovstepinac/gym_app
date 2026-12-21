import * as exercisesView from './views/exercises.js';

const view = document.getElementById('view');
const title = document.getElementById('title');
const TABS = ['exercises', 'workout', 'progress'];
const TITLES = { exercises: 'Vježbe', workout: 'Trening', progress: 'Progress', settings: 'Postavke' };
let current = null;

function placeholder(text) {
  return { render: async c => { c.innerHTML = `<div class="empty-state glass"><strong>Uskoro</strong>${text}</div>`; } };
}
const VIEWS = {
  exercises: exercisesView,
  workout: placeholder('Zapisivanje serija, ponavljanja i kilaže dolazi u sljedećem koraku.'),
  progress: placeholder('Progress slike, usporedba i podsjetnik dolaze u sljedećem koraku.'),
  settings: placeholder('Izvoz vježbi i backup dolaze u sljedećem koraku.'),
};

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

navigate('exercises');
