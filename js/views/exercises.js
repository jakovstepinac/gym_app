import { db } from '../db.js';
import { BUILTIN_EXERCISES } from '../data/builtin-exercises.js';
import { mergeExercises, groupExercises, stackVariants, CATEGORIES } from '../logic/exercises.js';
import { seedWeights } from '../logic/weights.js';
import { plural } from '../logic/workouts.js';
import { openSheet } from './sheet.js';
import { isScreenOpen } from './screen.js';
import { POSES } from '../anim/poses.js';
import { drawStickman } from '../anim/stickman.js';
import { openWeightSheet, loadWorking, paintPair } from './weight-sheet.js';
import { openExerciseDetail } from './exercise-detail.js';
import { openPosture } from './posture.js';
import { openExerciseForm } from './exercise-form.js';

export const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
let category = CATEGORIES.includes(localStorage.getItem('lastCategory')) ? localStorage.getItem('lastCategory') : 'push';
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

/** Kartica vježbe (ikona, ime, pilula ispod) – ista na Vježbama i u Treningu. */
export function exerciseCard(ex, i) {
  const card = document.createElement('div');
  card.className = 'card glass press';
  card.style.setProperty('--i', Math.min(i, 12));
  card.dataset.id = ex.id;
  card.setAttribute('role', 'button');
  card.tabIndex = 0;
  card.setAttribute('aria-label', ex.name);
  card.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); card.click(); } });
  const name = Object.assign(document.createElement('div'), { className: 'name', textContent: ex.name });
  const pill = document.createElement('button');
  pill.className = 'weight-pill glass press';
  card.append(iconFor(ex), name, pill);
  return { card, pill };
}

/** Kartica za više vježbi istih mišića: iza nje viri "špil". */
export function stackCard(stack, i) {
  const made = exerciseCard(stack, i);
  made.card.classList.add('stack');
  made.card.setAttribute('aria-label', `${stack.name}: ${stackText(stack)}`);
  return made;
}
export const stackText = ({ variants: { length: n } }) => `${n} ${plural(n, 'vježba', 'vježbe', 'vježbi')}`;

/** Lebdeći prozor s vježbama iz jedne kartice; makeCard(ex, i, island) vraća element kartice. */
export function openIsland(stack, makeCard) {
  if (document.querySelector('.sheet:not(.closing)')) return; // brzi dvostruki dodir
  const box = document.createElement('div');
  box.innerHTML = '<h3></h3><p class="sheet-note">Rade iste mišiće. Odaberi jednu ili napravi više njih.</p><div class="grid sheet-scroll"></div><button class="btn ghost glass press" data-close>Zatvori</button>';
  box.querySelector('h3').textContent = stack.name;
  const island = openSheet(box);
  island.el.classList.add('island');
  box.querySelector('.grid').append(...stack.variants.map((ex, i) => makeCard(ex, i, island)));
  box.querySelector('[data-close]').addEventListener('click', island.close);
}

/** PUSH/PULL/LEGS prekidač. onPick(cat) se zove pri promjeni. */
export function segmented(current, onPick) {
  const el = document.createElement('div');
  el.className = 'segmented glass no-swipe';
  el.innerHTML = `<span class="seg-thumb" style="transform:translateX(${CATEGORIES.indexOf(current) * 100}%)"></span>
    ${CATEGORIES.map(k => `<button class="press ${k === current ? 'active' : ''}" data-cat="${k}">${LABELS[k]}</button>`).join('')}`;
  el.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
    const cat = b.dataset.cat;
    el.querySelector('.seg-thumb').style.transform = `translateX(${CATEGORIES.indexOf(cat) * 100}%)`;
    el.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('active', x === b));
    onPick(cat);
  }));
  return el;
}

/** Kartice po podgrupama; makeCard(ex, i) vraća element kartice. */
export function groupedGrid(el, groups, makeCard) {
  el.replaceChildren();
  let i = 0;
  for (const { group, items } of groups) {
    const title = Object.assign(document.createElement('h3'), { className: 'group-title', textContent: group });
    title.style.setProperty('--i', Math.min(i, 12));
    const grid = Object.assign(document.createElement('div'), { className: 'grid' });
    for (const ex of items) grid.append(makeCard(ex, i++));
    el.append(title, grid);
  }
  return i;
}

/** Ponovno pokreni kaskadnu animaciju kartica (pri promjeni PUSH/PULL/LEGS). */
export function replayCascade(el) {
  const pane = el.closest('.pane');
  if (!pane?.classList.contains('settled')) return;
  pane.classList.remove('settled');
  clearTimeout(pane._settle);
  pane._settle = setTimeout(() => pane.classList.add('settled'), 900);
}

async function kgMap(groups) {
  const all = groups.flatMap(g => g.items), workouts = await db.getAll('workouts');
  return new Map(await Promise.all(all.map(async e => [e.id, await loadWorking(e, workouts)])));
}

export async function render(c) {
  container = c;
  const home = document.createElement('button');
  home.className = 'home-link press';
  home.innerHTML = '<span>Držanje <small>vježbe za doma</small></span><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
  home.addEventListener('click', openPosture);
  c.replaceChildren(segmented(category, switchCategory), home, Object.assign(document.createElement('div'), { className: 'groups' }));
  await fillCategory();
}

let fills = 0;
async function fillCategory(animate = false) {
  const mine = ++fills;
  const plain = groupExercises(await getExercises(), category);
  const kgs = await kgMap(plain);
  if (mine !== fills) return null; // u međuvremenu je odabrana druga skupina
  const groups = stackVariants(plain);
  const el = container.querySelector('.groups');
  if (animate) replayCascade(el);
  const single = (ex, i, onOpen) => {
    const { card, pill } = exerciseCard(ex, i);
    paintPair(pill, kgs.get(ex.id));
    pill.addEventListener('click', async e => {
      e.stopPropagation();
      if (!await openWeightSheet(ex)) return;
      kgs.set(ex.id, await loadWorking(ex));
      paintPair(pill, kgs.get(ex.id));
    });
    card.addEventListener('click', onOpen ?? (() => openExerciseDetail(ex, { onClose: () => fillCategory() })));
    return card;
  };
  const openStack = stack => openIsland(stack, (ex, i, island) => single(ex, i, async () => {
    await openExerciseDetail(ex, { onClose: all => backToStack(stack.id, all) });
    island.close();
  }));
  const n = groupedGrid(el, groups, (item, i) => {
    if (!item.variants) return single(item, i);
    const { card, pill } = stackCard(item, i);
    pill.classList.add('empty');
    pill.textContent = stackText(item);
    card.addEventListener('click', () => openStack(item));
    return card;
  });
  const add = document.createElement('button');
  add.className = 'card add glass press';
  add.style.setProperty('--i', Math.min(n, 12));
  add.innerHTML = '<span class="plus">+</span><span>Nova vježba</span>';
  add.addEventListener('click', async () => { if (await openExerciseForm(undefined, category)) fillCategory(); });
  const addGrid = Object.assign(document.createElement('div'), { className: 'grid add-grid' });
  addGrid.append(add);
  el.append(addGrid);
  return id => {
    const stack = groups.flatMap(g => g.items).find(x => x.id === id && x.variants);
    if (stack) openStack(stack);
  };
}

/** Iz vježbe natrag u izbor iz kojeg je otvorena (osim ako se mijenja tab). */
async function backToStack(id, all) {
  const [reopen] = await Promise.all([fillCategory(), new Promise(r => setTimeout(r, 300))]); // ekran prvo odklizne
  if (!all && !isScreenOpen() && document.querySelector('.tab.active')?.dataset.tab === 'exercises') reopen?.(id);
}

/** Osvježi kartice (npr. nakon vraćanja backupa). */
export function refreshGrid() { if (container) fillCategory(); }

function switchCategory(cat) {
  if (cat === category) return;
  category = cat;
  localStorage.setItem('lastCategory', cat);
  fillCategory(true);
}
