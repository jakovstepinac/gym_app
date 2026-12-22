// Završeni trening: pregled, ispravljanje serija i brisanje.
import { db } from '../db.js';
import { cleanEntries, setProblem, sameSets, formatSets, formatMinutes, workoutDay } from '../logic/workouts.js';
import { getExercises, LABELS } from './exercises.js';
import { escapeHtml } from './weight-sheet.js';
import { setPicker, bindCell } from './picker.js';
import { openSheet } from './sheet.js';
import { confirmDialog, toast } from './dialog.js';

export function openWorkout(w, title, onChange) {
  const box = document.createElement('div');
  const sheet = openSheet(box);
  const head = () => `<h3>${LABELS[w.day] ?? ''} · ${title}</h3>`;

  function view() {
    box.innerHTML = `
      ${head()}
      ${w.duration > 0 ? `<p class="sheet-note">Trajanje: ${formatMinutes(w.duration)}</p>` : ''}
      <ul class="history sheet-scroll">${w.entries.map(e => `<li><span>${escapeHtml(e.name)}</span><span>${escapeHtml(formatSets(e.sets))}</span></li>`).join('')}</ul>
      <div class="row-btns"><button class="btn danger glass press" data-del>Obriši trening</button><button class="btn primary press" data-edit-w>Ispravi</button></div>`;
    box.querySelector('[data-edit-w]').addEventListener('click', edit);
    box.querySelector('[data-del]').addEventListener('click', async () => {
      if (!await confirmDialog('Obrisati ovaj trening?', { ok: 'Obriši', danger: true })) return;
      await db.delete('workouts', w.id);
      sheet.close();
      onChange();
    });
  }

  function edit() {
    const entries = w.entries.map(e => ({ ...e, sets: e.sets.map(s => ({ reps: String(s.reps), kg: s.kg == null ? '' : String(s.kg).replace('.', ','), ...(s.unit && { unit: s.unit }) })) }));
    const problem = s => (String(s.reps).trim() === '' ? 'reps' : setProblem(s));
    let at = [entries.findIndex(e => e.sets.length), 0]; // [vježba, serija] u biraču
    const picker = setPicker((k, text) => {
      const inp = box.querySelector(`input[data-e="${at[0]}"][data-s="${at[1]}"][data-k="${k}"]`);
      if (!inp || inp.value === text) return;
      inp.value = text;
      inp.dispatchEvent(new Event('input'));
    });
    const select = (ei, si) => {
      const s = entries[ei]?.sets[si];
      picker.el.hidden = !s;
      box.querySelectorAll('.edit-grid .field').forEach(i => { i.classList.toggle('sel', Number(i.dataset.e) === ei && Number(i.dataset.s) === si); i.classList.remove('cell'); });
      if (!s) return;
      at = [ei, si];
      picker.show(s, si + 1);
    };
    const draw = () => {
      const top = box.querySelector('.sheet-scroll')?.scrollTop ?? 0;
      box.innerHTML = `
        ${head()}
        <div class="sheet-scroll edit-list">${entries.map((e, ei) => `
          <section><h4>${escapeHtml(e.name)}</h4>
            <div class="set-grid edit-grid">${e.sets.map((s, si) => `
              <span class="set-no">${si + 1}</span>
              <input class="field glass" inputmode="numeric" data-e="${ei}" data-s="${si}" data-k="reps" aria-label="${escapeHtml(e.name)}, ponavljanja, ${si + 1}. serija" value="${escapeHtml(s.reps)}" placeholder="pon.">
              <input class="field glass" inputmode="decimal" data-e="${ei}" data-s="${si}" data-k="kg" aria-label="${escapeHtml(e.name)}, kilaža, ${si + 1}. serija" value="${escapeHtml(s.kg)}" placeholder="kg">
              <button class="x press" data-e="${ei}" data-rm="${si}" aria-label="Makni seriju">×</button>`).join('')}
            </div>
            <button class="link press" data-add="${ei}">+ Serija</button>
          </section>`).join('')}
        </div>
        <div data-picker></div>
        <div class="row-btns"><button class="btn ghost glass press" data-cancel>Odustani</button><button class="btn primary press" data-save>Spremi</button></div>`;
      box.querySelector('.sheet-scroll').scrollTop = top;
      const mark = (ei, si) => {
        const p = problem(entries[ei].sets[si]);
        box.querySelectorAll(`input[data-e="${ei}"][data-s="${si}"]`).forEach(i => i.classList.toggle('invalid', p === i.dataset.k));
      };
      entries.forEach((e, ei) => e.sets.forEach((_, si) => mark(ei, si)));
      box.querySelectorAll('input').forEach(i => i.addEventListener('input', () => {
        entries[i.dataset.e].sets[i.dataset.s][i.dataset.k] = i.value;
        mark(i.dataset.e, i.dataset.s);
        if (document.activeElement === i) picker.show(entries[i.dataset.e].sets[i.dataset.s], Number(i.dataset.s) + 1);
      }));
      box.querySelector('[data-picker]').append(picker.el);
      box.querySelectorAll('.edit-grid input').forEach(i => bindCell(i, () => select(Number(i.dataset.e), Number(i.dataset.s))));
      const near = Math.max(0, Math.min(at[1], (entries[at[0]]?.sets.length ?? 0) - 1));
      select(at[0], near);
      box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { entries[b.dataset.e].sets.splice(Number(b.dataset.rm), 1); draw(); }));
      box.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
        const { sets } = entries[b.dataset.add];
        sets.push({ reps: '', kg: '', ...(entries[b.dataset.add].exerciseId === 'daily-plank' && { unit: 's' }), ...sets.at(-1) });
        at = [Number(b.dataset.add), sets.length - 1];
        draw();
      }));
      box.querySelector('[data-cancel]').addEventListener('click', view);
      box.querySelector('[data-save]').addEventListener('click', save);
    };
    async function save() {
      if (entries.some(e => e.sets.some(problem))) { toast('Provjeri crveno označena polja'); return; }
      const next = cleanEntries(entries);
      if (!next.length) { toast('Nema nijedne serije – obriši cijeli trening'); return; }
      if (sameSets(next, w.entries)) { view(); return; }
      let { day } = w;
      if (next.length !== w.entries.length) { // maknuta vježba može promijeniti dan (push/pull/legs)
        const cats = new Map((await getExercises()).map(e => [e.id, e.category]));
        day = workoutDay(next.map(e => ({ category: cats.get(e.exerciseId) ?? w.day })));
      }
      w = { ...w, day, entries: next };
      await db.put('workouts', w);
      onChange();
      view();
      toast('Trening ispravljen');
    }
    draw();
  }
  view();
}
