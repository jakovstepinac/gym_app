import { db } from '../db.js';
import { parseKg, formatKg, kgText } from '../logic/weights.js';
import { workingWeights } from '../logic/working.js';
import { metaOf, saveMeta } from './meta.js';
import { openSheet, single } from './sheet.js';

export async function getWeights(exerciseId) {
  return db.getAllByIndex('weights', 'exerciseId', exerciseId);
}

export async function saveWeight(exerciseId, kg) {
  await db.put('weights', { id: crypto.randomUUID(), exerciseId, kg, date: new Date().toISOString() });
}

/** Početna i max težina vježbe (workouts se može predati ako je već učitan). */
export async function loadWorking({ id, step }, workouts) {
  return workingWeights(id, await getWeights(id), workouts ?? await db.getAll('workouts'), metaOf(id).start, step);
}

/** Pilula s dvije težine. "~" = gruba procjena dok nema treninga. */
export function paintPair(pill, w) {
  const has = w.start != null || w.max != null;
  pill.classList.add('pair');
  pill.classList.toggle('has', has);
  pill.classList.toggle('empty', !has);
  pill.innerHTML = has
    ? `<span><small>Početna</small>${w.estimated ? '~' : ''}${kgText(w.start) || '—'}</span><span><small>Max</small>${formatKg(w.max)}</span>`
    : '+ Težina';
  pill.setAttribute('aria-label', has ? `Početna ${formatKg(w.start)}, max ${formatKg(w.max)}` : 'Upiši težinu');
}

/** Uređivanje obje težine. Vraća true ako je nešto spremljeno. */
export const openWeightSheet = single(async exercise => {
  const before = await loadWorking(exercise);
  return new Promise(resolve => {
    let saved = false;
    const box = document.createElement('div');
    box.innerHTML = `
      <h3>${escapeHtml(exercise.name)}</h3>
      <div class="pair-edit">${[['start', 'Početna'], ['max', 'Max']].map(([k, label]) => `
        <div><label>${label} (kg)
          <input class="kg-input glass" data-k="${k}" inputmode="decimal" autocomplete="off" value="${kgText(before[k])}" placeholder="0"></label></div>`).join('')}
      </div>
      <p class="sheet-note pair-note">Obje se same promijene nakon treninga. Max je najteža serija, a početna se računa: oko 10 ponavljanja i još 3 u rezervi.</p>
      <div class="error"></div>
      <div class="row-btns" style="margin-top:4px"><button class="btn primary press" data-save>Spremi</button></div>`;
    const err = box.querySelector('.error');
    const input = Object.fromEntries([...box.querySelectorAll('input')].map(i => [i.dataset.k, i]));
    const clear = () => { Object.values(input).forEach(i => i.classList.remove('invalid')); err.textContent = ''; };
    for (const k of ['start', 'max']) {
      input[k].addEventListener('input', clear);
      input[k].addEventListener('focus', () => input[k].select());
    }
    const save = single(async () => {
      const read = k => (input[k].value.trim() === '' && before[k] == null ? null : parseKg(input[k].value) ?? undefined);
      const start = read('start'), max = read('max');
      const fail = (k, text) => { input[k].classList.add('invalid'); err.textContent = text; };
      if (start === undefined) return fail('start', 'Neispravna početna težina');
      if (max === undefined || (max === null && start !== null)) return fail('max', 'Upiši ispravan max');
      const guess = !before.typed && start === before.start; // nedirnuta izračunata početna prati novi max
      if (!guess && start !== null && start > max) return fail('start', 'Početna ne može biti veća od max');
      if (max !== null && max !== before.max) { await saveWeight(exercise.id, max); saved = true; }
      if (start !== null && start !== before.start) { saveMeta(exercise.id, { ...metaOf(exercise.id), start: { kg: start, date: new Date().toISOString() } }); saved = true; }
      sheet.close();
    });
    box.querySelector('[data-save]').addEventListener('click', save);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) save(); });
    const sheet = openSheet(box, { onClose: () => resolve(saved) });
  });
});

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
