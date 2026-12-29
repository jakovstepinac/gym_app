// Bilješka i cilj uz vježbu (npr. "sjedalo na 4", 3×10). Čuva se u localStorage, ide i u backup.
import { normalizeMeta, parseGoal } from '../logic/goals.js';
import { escapeHtml } from './weight-sheet.js';
import { STEP } from '../logic/working.js';
import { kgText } from '../logic/weights.js';
import { toast } from './dialog.js';

export const META_KEY = 'exMeta';
export function loadMeta() {
  try { return normalizeMeta(JSON.parse(localStorage.getItem(META_KEY) ?? 'null')); } catch { return {}; }
}
export const metaOf = id => loadMeta()[id] ?? { note: '', goal: null };
export const saveMeta = (id, meta) => localStorage.setItem(META_KEY, JSON.stringify(normalizeMeta({ ...loadMeta(), [id]: meta })));

/** Gumb s ciljem i bilješkom (dodir = uređivanje). */
export function metaButton(id) {
  const { note, goal } = metaOf(id);
  const text = [goal && `Cilj ${goal.sets}×${goal.reps}`, note && escapeHtml(note)].filter(Boolean).join(' · ');
  return `<button class="meta-line press ${text ? 'has' : ''}" data-meta>${text || '+ Cilj i bilješka'}</button>`;
}

/** Nacrtaj obrazac u box; onDone() kad je gotov (spremljeno ili odustao). */
export function metaForm(box, ex, onDone) {
  const { note, goal } = metaOf(ex.id);
  box.innerHTML = `
    <h3>${escapeHtml(ex.name)}</h3>
    <label class="target-row"><span>Cilj<small>serije × ${ex.unit === 's' ? 'sekunde' : 'ponavljanja'}; kad ga ispuniš, dobiješ prijedlog +${kgText(ex.step ?? STEP)} kg</small></span></label>
    <div class="goal-row">
      <input class="field glass" data-sets inputmode="numeric" aria-label="Cilj: broj serija" placeholder="3" value="${goal?.sets ?? ''}"><b>×</b>
      <input class="field glass" data-reps inputmode="numeric" aria-label="Cilj: ${ex.unit === 's' ? 'sekunde' : 'broj ponavljanja'}" placeholder="10" value="${goal?.reps ?? ''}">
    </div>
    <textarea class="field glass" data-note maxlength="200" aria-label="Bilješka" placeholder="Bilješka, npr. sjedalo na 4, uski hvat">${escapeHtml(note)}</textarea>
    <div class="row-btns" style="margin-top:4px"><button class="btn ghost glass press" data-cancel>Odustani</button><button class="btn primary press" data-save>Spremi</button></div>`;
  const [a, b] = [box.querySelector('[data-sets]'), box.querySelector('[data-reps]')];
  [a, b].forEach(i => i.addEventListener('input', () => [a, b].forEach(x => x.classList.remove('invalid'))));
  box.querySelector('[data-cancel]').addEventListener('click', onDone);
  box.querySelector('[data-save]').addEventListener('click', () => {
    const next = parseGoal(a.value, b.value);
    [a, b].forEach(i => i.classList.toggle('invalid', next === undefined));
    if (next === undefined) { toast('Upiši npr. 3 × 10 ili ostavi oba prazna'); return; }
    saveMeta(ex.id, { ...metaOf(ex.id), note: box.querySelector('[data-note]').value, goal: next });
    onDone();
  });
}
