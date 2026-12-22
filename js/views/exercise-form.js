import { db } from '../db.js';
import { CATEGORIES, validateNewExercise } from '../logic/exercises.js';
import { openSheet, single } from './sheet.js';
import { escapeHtml } from './weight-sheet.js';

const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };

/** Nova vježba (existing undefined) ili uređivanje korisnikove. Vraća true ako je spremljeno. */
export const openExerciseForm = single(async (existing, defaultCategory = 'push') => {
  const { getExercises } = await import('./exercises.js');
  const all = await getExercises();
  let category = existing?.category ?? defaultCategory;

  return new Promise(resolve => {
    let saved = false;
    const box = document.createElement('div');
    box.innerHTML = `
      <h3>${existing ? 'Uredi vježbu' : 'Nova vježba'}</h3>
      <input class="field glass" name="name" placeholder="Ime vježbe" autocomplete="off" value="${escapeHtml(existing?.name ?? '')}">
      <div class="segmented glass" style="margin:0 0 12px">
        <span class="seg-thumb" style="transform:translateX(${CATEGORIES.indexOf(category) * 100}%)"></span>
        ${CATEGORIES.map(k => `<button class="press ${k === category ? 'active' : ''}" data-cat="${k}">${LABELS[k]}</button>`).join('')}
      </div>
      <textarea class="field glass" name="instructions" placeholder="Upute (nije obavezno)">${escapeHtml(existing?.instructions ?? '')}</textarea>
      <div class="error"></div>
      <div class="row-btns" style="margin-top:0"><button class="btn primary press" data-save>Spremi</button></div>`;

    const nameEl = box.querySelector('[name=name]');
    const err = box.querySelector('.error');
    box.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      category = b.dataset.cat;
      box.querySelector('.seg-thumb').style.transform = `translateX(${CATEGORIES.indexOf(category) * 100}%)`;
      box.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('active', x === b));
    }));

    box.querySelector('[data-save]').addEventListener('click', single(async () => {
      const input = { name: nameEl.value.trim().replace(/\s+/g, ' '), category };
      const problem = validateNewExercise(input, all, existing?.id);
      if (problem) { err.textContent = problem; nameEl.classList.add('invalid'); return; }
      await db.put('exercises', {
        id: existing?.id ?? `u-${crypto.randomUUID()}`,
        name: input.name,
        category,
        instructions: box.querySelector('[name=instructions]').value.trim(),
        mistakes: [],
      });
      saved = true;
      sheet.close();
    }));
    nameEl.addEventListener('input', () => { nameEl.classList.remove('invalid'); err.textContent = ''; });

    const sheet = openSheet(box, { onClose: () => resolve(saved) });
    if (!existing) setTimeout(() => nameEl.focus(), 350);
  });
});
