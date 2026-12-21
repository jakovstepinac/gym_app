import { db } from '../db.js';
import { BUILTIN_EXERCISES } from '../data/builtin-exercises.js';
import { mergeExercises, groupExercises, CATEGORIES } from '../logic/exercises.js';
import { currentKg, formatKg, seedWeights } from '../logic/weights.js';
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

/** Upiši početne težine iz popisa za vježbe koje još nemaju nijednu težinu (jednom po vježbi). */
export async function seedStartingWeights() {
  const entries = seedWeights(await getExercises(), await db.getAll('weights'), new Date().toISOString());
  for (const e of entries) await db.put('weights', e);
}

async function loadCategory(cat) {
  const groups = groupExercises(await getExercises(), cat);
  const all = groups.flatMap(g => g.items);
  const kgs = new Map(await Promise.all(all.map(async e => [e.id, currentKg(await getWeights(e.id))])));
  return { groups, kgs };
}

export async function render(c, { heroId } = {}) {
  container = c;
  setTitle('Vježbe');
  const { groups, kgs } = await loadCategory(category);

  c.innerHTML = `
    <div class="segmented glass">
      <span class="seg-thumb" style="transform:translateX(${CATEGORIES.indexOf(category) * 100}%)"></span>
      ${CATEGORIES.map(k => `<button class="press ${k === category ? 'active' : ''}" data-cat="${k}">${LABELS[k]}</button>`).join('')}
    </div>
    <div class="groups"></div>`;

  c.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => switchCategory(b.dataset.cat)));
  fillGroups(c.querySelector('.groups'), groups, kgs, heroId);
  if (heroId) c.querySelector(`.card[data-id="${CSS.escape(heroId)}"]`)?.scrollIntoView({ block: 'center' });
}

function fillGroups(el, groups, kgs, heroId) {
  el.replaceChildren();
  let i = 0;
  for (const { group, items } of groups) {
    const title = Object.assign(document.createElement('h3'), { className: 'group-title', textContent: group });
    title.style.setProperty('--i', i);
    const grid = Object.assign(document.createElement('div'), { className: 'grid' });
    for (const ex of items) grid.append(makeCard(ex, kgs.get(ex.id), i++, heroId));
    el.append(title, grid);
  }
  const add = document.createElement('button');
  add.className = 'card add glass press';
  add.style.setProperty('--i', Math.min(i, 12));
  add.innerHTML = '<span class="plus">+</span><span>Nova vježba</span>';
  add.addEventListener('click', async () => {
    if (await openExerciseForm(undefined, category)) render(container);
  });
  const addGrid = Object.assign(document.createElement('div'), { className: 'grid add-grid' });
  addGrid.append(add);
  el.append(addGrid);
}

function makeCard(ex, kg, i, heroId) {
  const card = document.createElement('div');
  card.className = 'card glass press';
  card.style.setProperty('--i', Math.min(i, 12));
  card.dataset.id = ex.id;
  const icon = iconFor(ex);
  const name = Object.assign(document.createElement('div'), { className: 'name', textContent: ex.name });
  const pill = document.createElement('button');
  pill.className = `weight-pill glass press ${kg == null ? 'empty' : 'has'}`;
  pill.textContent = formatKg(kg);
  card.append(icon, name, pill);
  if (ex.id === heroId) { setHeroNames(card, true); card.style.animation = 'none'; }

  pill.addEventListener('click', async e => {
    e.stopPropagation();
    const before = currentKg(await getWeights(ex.id));
    const next = await openWeightSheet(ex);
    if (next === undefined) return;
    pill.classList.toggle('has', next != null);
    pill.classList.toggle('empty', next == null);
    countTo(pill, before, next, formatKg);
  });
  card.addEventListener('click', () => openDetail(ex, card));
  return card;
}

function setHeroNames(card, on) {
  card.style.viewTransitionName = on ? 'hero' : '';
  card.querySelector('.icon').style.viewTransitionName = on ? 'hero-icon' : '';
  card.querySelector('.name').style.viewTransitionName = on ? 'hero-name' : '';
}

async function switchCategory(cat) {
  if (cat === category) return;
  category = cat;
  localStorage.setItem('lastCategory', cat);
  // klizač se pomiče odmah, kartice ulaze kaskadno
  container.querySelector('.seg-thumb').style.transform = `translateX(${CATEGORIES.indexOf(cat) * 100}%)`;
  container.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  const { groups, kgs } = await loadCategory(cat);
  fillGroups(container.querySelector('.groups'), groups, kgs);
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
