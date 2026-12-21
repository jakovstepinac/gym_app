import { db } from '../db.js';
import { parseKg, stepKg, currentKg } from '../logic/weights.js';
import { openSheet } from './sheet.js';

export async function getWeights(exerciseId) {
  return db.getAllByIndex('weights', 'exerciseId', exerciseId);
}

export async function saveWeight(exerciseId, kg) {
  await db.put('weights', { id: crypto.randomUUID(), exerciseId, kg, date: new Date().toISOString() });
}

/** Otvori uređivanje težine. Vraća novu težinu ili undefined ako je odustao. */
export async function openWeightSheet(exercise) {
  const start = currentKg(await getWeights(exercise.id));
  return new Promise(resolve => {
    let result;
    const box = document.createElement('div');
    box.innerHTML = `
      <h3>${escapeHtml(exercise.name)}</h3>
      <div class="kg-editor">
        <button class="glass press" data-d="-2.5" aria-label="Manje 2,5 kg">−2,5</button>
        <input class="kg-input glass" inputmode="decimal" autocomplete="off" value="${start ?? ''}" placeholder="0">
        <button class="glass press" data-d="2.5" aria-label="Više 2,5 kg">+2,5</button>
      </div>
      <div class="unit">kg</div>
      <div class="error"></div>
      <div class="row-btns" style="margin-top:4px"><button class="btn primary press" data-save>Spremi</button></div>`;
    const input = box.querySelector('input');
    const err = box.querySelector('.error');
    box.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
      input.value = stepKg(parseKg(input.value), Number(b.dataset.d));
      input.classList.remove('invalid'); err.textContent = '';
    }));
    const save = async () => {
      const kg = parseKg(input.value);
      if (kg === null) { input.classList.add('invalid'); err.textContent = 'Neispravna težina'; return; }
      if (kg !== start) await saveWeight(exercise.id, kg);
      result = kg;
      sheet.close();
    };
    box.querySelector('[data-save]').addEventListener('click', save);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    const sheet = openSheet(box, { onClose: () => resolve(result) });
  });
}

/** Broj na pilici "odbroji" do nove vrijednosti. */
export function countTo(el, from, to, format) {
  if (from == null || to == null || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(to); return; }
  const t0 = performance.now(), dur = 450;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - (1 - p) ** 3;
    el.textContent = format(Math.round((from + (to - from) * e) * 2) / 2);
    if (p < 1) requestAnimationFrame(step); else el.textContent = format(to);
  };
  requestAnimationFrame(step);
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
