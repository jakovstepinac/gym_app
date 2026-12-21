import { db } from '../db.js';
import { BUILTIN_EXERCISES } from '../data/builtin-exercises.js';
import { mergeExercises, CATEGORIES } from '../logic/exercises.js';
import { currentKg, formatKg } from '../logic/weights.js';
import { POSES } from '../anim/poses.js';
import { drawStickman } from '../anim/stickman.js';
import { transition, setTitle } from '../app.js';
import { openWeightSheet, getWeights, countTo, escapeHtml } from './weight-sheet.js';
import { openExerciseDetail } from './exercise-detail.js';
import { openExerciseForm } from './exercise-form.js';

const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
let category = localStorage.getItem('lastCategory') ?? 'push';
let container;

export async function getExercises() {
  return mergeExercises(BUILTIN_EXERCISES, await db.getAll('exercises'));
}

export function iconFor(exercise) {
  const anim = POSES[exercise.animation];
  if (!anim) return Object.assign(document.createElement('div'), { className: 'icon no-anim', textContent: 'bez animacije' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  drawStickman(svg, anim, 0);
  return svg;
}

export async function render(c, { heroId } = {}) {
  container = c;
  setTitle('Vježbe');
  const all = await getExercises();
  const list = all.filter(e => e.category === category).sort((a, b) => a.name.localeCompare(b.name, 'hr'));
  const kgs = await Promise.all(list.map(async e => currentKg(await getWeights(e.id))));

  c.innerHTML = `
    <div class="segmented glass">
      <span class="seg-thumb" style="transform:translateX(${CATEGORIES.indexOf(category) * 100}%)"></span>
      ${CATEGORIES.map(k => `<button class="press ${k === category ? 'active' : ''}" data-cat="${k}">${LABELS[k]}</button>`).join('')}
    </div>
    <div class="grid"></div>`;

  c.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => switchCategory(b.dataset.cat)));
  fillGrid(c.querySelector('.grid'), list, kgs, heroId);
}

function fillGrid(grid, list, kgs, heroId) {
  grid.replaceChildren();
  list.forEach((ex, i) => {
    const card = document.createElement('div');
    card.className = 'card glass press';
    card.style.setProperty('--i', i);
    card.dataset.id = ex.id;
    const icon = iconFor(ex);
    const name = Object.assign(document.createElement('div'), { className: 'name', textContent: ex.name });
    const pill = document.createElement('button');
    pill.className = `weight-pill glass press ${kgs[i] == null ? 'empty' : 'has'}`;
    pill.textContent = formatKg(kgs[i]);
    card.append(icon, name, pill);
    if (ex.id === heroId) { setHeroNames(card, true); card.style.animation = 'none'; }

    pill.addEventListener('click', async e => {
      e.stopPropagation();
      const before = currentKg(await getWeights(ex.id));
      const kg = await openWeightSheet(ex);
      if (kg === undefined) return;
      pill.classList.toggle('has', kg != null);
      pill.classList.toggle('empty', kg == null);
      countTo(pill, before, kg, formatKg);
    });
    card.addEventListener('click', () => openDetail(ex, card));
    grid.append(card);
  });

  const add = document.createElement('button');
  add.className = 'card add glass press';
  add.style.setProperty('--i', list.length);
  add.innerHTML = '<span class="plus">+</span><span>Nova vježba</span>';
  add.addEventListener('click', async () => {
    if (await openExerciseForm(undefined, category)) render(container);
  });
  grid.append(add);
}

function setHeroNames(card, on) {
  card.style.viewTransitionName = on ? 'hero' : '';
  card.querySelector('.icon').style.viewTransitionName = on ? 'hero-icon' : '';
  card.querySelector('.name').style.viewTransitionName = on ? 'hero-name' : '';
}

async function switchCategory(cat) {
  if (cat === category) return;
  const dir = CATEGORIES.indexOf(cat) > CATEGORIES.indexOf(category) ? 'fwd' : 'back';
  category = cat;
  localStorage.setItem('lastCategory', cat);
  // klizač se pomiče odmah, kartice ulaze kaskadno
  container.querySelector('.seg-thumb').style.transform = `translateX(${CATEGORIES.indexOf(cat) * 100}%)`;
  container.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  const all = await getExercises();
  const list = all.filter(e => e.category === cat).sort((a, b) => a.name.localeCompare(b.name, 'hr'));
  const kgs = await Promise.all(list.map(async e => currentKg(await getWeights(e.id))));
  const grid = container.querySelector('.grid');
  grid.style.setProperty('--shift', dir === 'fwd' ? '18px' : '-18px');
  fillGrid(grid, list, kgs);
}

async function openDetail(ex, card) {
  setHeroNames(card, true);
  await transition(async () => {
    setHeroNames(card, false);
    window.scrollTo(0, 0);
    await openExerciseDetail(ex, container, {
      onBack: () => transition(() => render(container, { heroId: ex.id }))
        .then(() => { const c = container.querySelector(`.card[data-id="${CSS.escape(ex.id)}"]`); if (c) setHeroNames(c, false); }),
      onChanged: () => transition(() => render(container), 'back'),
    });
  });
}
