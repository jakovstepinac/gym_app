import { db } from '../db.js';
import { parseKg, formatKg } from '../logic/weights.js';
import { workingWeights } from '../logic/working.js';
import { metaOf, saveMeta } from './meta.js';
import { openSheet } from './sheet.js';
import { kgWheel, kgText } from './wheel.js';

export async function getWeights(exerciseId) {
  return db.getAllByIndex('weights', 'exerciseId', exerciseId);
}

export async function saveWeight(exerciseId, kg) {
  await db.put('weights', { id: crypto.randomUUID(), exerciseId, kg, date: new Date().toISOString() });
}

/** Početna i max težina vježbe (workouts se može predati ako je već učitan). */
export async function loadWorking(exerciseId, workouts) {
  return workingWeights(exerciseId, await getWeights(exerciseId), workouts ?? await db.getAll('workouts'), metaOf(exerciseId).start);
}

/** Pilula s dvije težine. "~" = početna je procjena dok nema treninga. */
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
export async function openWeightSheet(exercise) {
  const before = await loadWorking(exercise.id);
  return new Promise(resolve => {
    let saved = false;
    const box = document.createElement('div');
    box.innerHTML = `
      <h3>${escapeHtml(exercise.name)}</h3>
      <div class="pair-edit">${[['start', 'Početna'], ['max', 'Max']].map(([k, label]) => `
        <div data-col="${k}"><label>${label} <small>kg</small>
          <input class="kg-input glass" data-k="${k}" inputmode="decimal" autocomplete="off" value="${kgText(before[k])}" placeholder="0"></label></div>`).join('')}
      </div>
      <p class="sheet-note pair-note">Obje se same promijene nakon treninga: početna je prva serija, max najteža.</p>
      <div class="error"></div>
      <div class="row-btns" style="margin-top:4px"><button class="btn primary press" data-save>Spremi</button></div>`;
    const err = box.querySelector('.error');
    const input = Object.fromEntries([...box.querySelectorAll('input')].map(i => [i.dataset.k, i]));
    const clear = () => { Object.values(input).forEach(i => i.classList.remove('invalid')); err.textContent = ''; };
    const wheels = {};
    for (const k of ['start', 'max']) {
      wheels[k] = kgWheel(kg => { input[k].value = kgText(kg); clear(); });
      box.querySelector(`[data-col="${k}"]`).append(wheels[k].el);
      input[k].addEventListener('input', () => { clear(); const kg = parseKg(input[k].value); if (kg != null) wheels[k].set(kg); });
    }
    const save = async () => {
      const read = k => (input[k].value.trim() === '' && before[k] == null ? null : parseKg(input[k].value) ?? undefined);
      const start = read('start'), max = read('max');
      const fail = (k, text) => { input[k].classList.add('invalid'); err.textContent = text; };
      if (start === undefined) return fail('start', 'Neispravna početna težina');
      if (max === undefined || (max === null && start !== null)) return fail('max', 'Upiši ispravan max');
      if (start !== null && start > max) return fail('start', 'Početna ne može biti veća od max');
      if (max !== null && max !== before.max) { await saveWeight(exercise.id, max); saved = true; }
      if (start !== null && start !== before.start) { saveMeta(exercise.id, { ...metaOf(exercise.id), start: { kg: start, date: new Date().toISOString() } }); saved = true; }
      sheet.close();
    };
    box.querySelector('[data-save]').addEventListener('click', save);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) save(); });
    const sheet = openSheet(box, { onClose: () => resolve(saved) });
    wheels.start.set(before.start); wheels.max.set(before.max);
  });
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
