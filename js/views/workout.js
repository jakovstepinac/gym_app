import { db } from '../db.js';
import { CATEGORIES } from '../logic/exercises.js';
import { currentKg, parseKg } from '../logic/weights.js';
import { lastResult, formatSets } from '../logic/workouts.js';
import { getExercises } from './exercises.js';
import { getWeights, escapeHtml } from './weight-sheet.js';
import { openSheet } from './sheet.js';

const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
const KEY = 'activeWorkout';
let container;

const loadActive = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const saveActive = w => localStorage.setItem(KEY, JSON.stringify(w));
const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });

export async function render(c) {
  container = c;
  const active = loadActive();
  if (active) return renderActive(c, active);
  const workouts = (await db.getAll('workouts')).sort((a, b) => b.date.localeCompare(a.date));
  c.innerHTML = `
    <button class="btn primary press big-start" data-start>Započni trening</button>
    <h3 class="list-title">Povijest</h3>
    ${workouts.length ? '' : '<div class="empty-state glass"><strong>Još nema treninga</strong>Završeni treninzi pojavit će se ovdje.</div>'}
    <div class="list">${workouts.map((w, i) => `
      <button class="row glass press" data-id="${w.id}" style="--i:${i}">
        <span class="row-tag">${LABELS[w.day] ?? ''}</span>
        <span class="row-main">${fmtDate(w.date)}</span>
        <span class="row-sub">${w.entries.length} vj.</span>
      </button>`).join('')}</div>`;
  c.querySelector('[data-start]').addEventListener('click', startWorkout);
  c.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => showWorkout(workouts.find(w => w.id === b.dataset.id))));
}

function showWorkout(w) {
  const box = document.createElement('div');
  box.innerHTML = `
    <h3>${LABELS[w.day] ?? ''} · ${fmtDate(w.date)}</h3>
    <ul class="history">${w.entries.map(e => `<li><span>${escapeHtml(e.name)}</span><span>${formatSets(e.sets)}</span></li>`).join('')}</ul>
    <div class="row-btns"><button class="btn danger glass press" data-del>Obriši trening</button></div>`;
  const sheet = openSheet(box);
  box.querySelector('[data-del]').addEventListener('click', async () => {
    if (!confirm('Obrisati ovaj trening?')) return;
    await db.delete('workouts', w.id);
    sheet.close();
    render(container);
  });
}

/** Odabir dana i vježbi. Vraća listu odabranih vježbi ili null. */
function pickExercises(all, day, exclude = []) {
  return new Promise(resolve => {
    let result = null;
    let current = day ?? 'push';
    const box = document.createElement('div');
    const draw = () => {
      const list = all.filter(e => e.category === current && !exclude.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name, 'hr'));
      box.innerHTML = `
        <h3>${day ? 'Dodaj vježbu' : 'Novi trening'}</h3>
        ${day ? '' : `<div class="segmented glass" style="margin:0 0 12px">
          <span class="seg-thumb" style="transform:translateX(${CATEGORIES.indexOf(current) * 100}%)"></span>
          ${CATEGORIES.map(k => `<button class="press ${k === current ? 'active' : ''}" data-cat="${k}">${LABELS[k]}</button>`).join('')}
        </div>`}
        <div class="pick-list">${list.map(e => `
          <label class="pick glass"><input type="checkbox" value="${e.id}" ${day ? '' : 'checked'}><span>${escapeHtml(e.name)}</span></label>`).join('')
          || '<p style="color:var(--muted)">Nema vježbi u ovoj kategoriji.</p>'}</div>
        <div class="row-btns"><button class="btn primary press" data-go>${day ? 'Dodaj' : 'Kreni'}</button></div>`;
      box.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { current = b.dataset.cat; draw(); }));
      box.querySelector('[data-go]').addEventListener('click', () => {
        const ids = [...box.querySelectorAll('input:checked')].map(i => i.value);
        if (!ids.length) return;
        result = { day: current, exercises: ids.map(id => all.find(e => e.id === id)) };
        sheet.close();
      });
    };
    draw();
    const sheet = openSheet(box, { onClose: () => resolve(result) });
  });
}

async function entryFor(ex) {
  const kg = currentKg(await getWeights(ex.id));
  return { exerciseId: ex.id, name: ex.name, sets: [{ reps: '', kg: kg == null ? '' : String(kg) }] };
}

async function startWorkout() {
  const picked = await pickExercises(await getExercises());
  if (!picked) return;
  const active = { id: crypto.randomUUID(), date: new Date().toISOString(), day: picked.day, entries: await Promise.all(picked.exercises.map(entryFor)) };
  saveActive(active);
  render(container);
}

async function renderActive(c, active) {
  const workouts = await db.getAll('workouts');
  c.innerHTML = `
    <div class="active-head"><span class="tag">${LABELS[active.day]} TRENING</span><span class="row-sub">${fmtDate(active.date)}</span></div>
    ${active.entries.map((e, ei) => {
      const last = lastResult(workouts, e.exerciseId);
      return `<section class="entry glass" style="--i:${ei}">
        <div class="entry-head"><strong>${escapeHtml(e.name)}</strong><button class="x press" data-rm-entry="${ei}" aria-label="Makni vježbu">×</button></div>
        <div class="last">${last ? `Zadnje: ${formatSets(last.sets)}` : 'Prvi put'}</div>
        <div class="set-grid"><span>#</span><span>Ponavljanja</span><span>kg</span><span></span>
        ${e.sets.map((s, si) => `
          <span class="set-no">${si + 1}</span>
          <input class="field glass" inputmode="numeric" data-e="${ei}" data-s="${si}" data-k="reps" value="${escapeHtml(s.reps)}" placeholder="0">
          <input class="field glass" inputmode="decimal" data-e="${ei}" data-s="${si}" data-k="kg" value="${escapeHtml(s.kg)}" placeholder="—">
          <button class="x press" data-rm-set="${ei}:${si}" aria-label="Makni seriju">×</button>`).join('')}
        </div>
        <button class="btn ghost glass press small" data-add-set="${ei}">+ Serija</button>
      </section>`;
    }).join('')}
    <button class="btn ghost glass press" data-add-ex style="width:100%;margin-top:4px">+ Vježba</button>
    <div class="row-btns"><button class="btn danger glass press" data-cancel>Odustani</button><button class="btn primary press" data-finish>Završi</button></div>`;

  c.querySelectorAll('input[data-k]').forEach(inp => inp.addEventListener('input', () => {
    active.entries[inp.dataset.e].sets[inp.dataset.s][inp.dataset.k] = inp.value;
    saveActive(active);
  }));
  c.querySelectorAll('[data-add-set]').forEach(b => b.addEventListener('click', () => {
    const sets = active.entries[b.dataset.addSet].sets;
    sets.push({ ...(sets.at(-1) ?? { reps: '', kg: '' }) });
    saveActive(active); renderActive(c, active);
  }));
  c.querySelectorAll('[data-rm-set]').forEach(b => b.addEventListener('click', () => {
    const [ei, si] = b.dataset.rmSet.split(':').map(Number);
    active.entries[ei].sets.splice(si, 1);
    saveActive(active); renderActive(c, active);
  }));
  c.querySelectorAll('[data-rm-entry]').forEach(b => b.addEventListener('click', () => {
    active.entries.splice(Number(b.dataset.rmEntry), 1);
    saveActive(active); renderActive(c, active);
  }));
  c.querySelector('[data-add-ex]').addEventListener('click', async () => {
    const picked = await pickExercises(await getExercises(), active.day, active.entries.map(e => e.exerciseId));
    if (!picked) return;
    active.entries.push(...await Promise.all(picked.exercises.map(entryFor)));
    saveActive(active); renderActive(c, active);
  });
  c.querySelector('[data-cancel]').addEventListener('click', () => {
    if (!confirm('Odustati od treninga? Upisane serije se neće spremiti.')) return;
    localStorage.removeItem(KEY);
    render(c);
  });
  c.querySelector('[data-finish]').addEventListener('click', async () => {
    const entries = active.entries.map(e => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets
        .map(s => ({ reps: parseInt(s.reps, 10), kg: parseKg(s.kg) }))
        .filter(s => Number.isInteger(s.reps) && s.reps > 0),
    })).filter(e => e.sets.length);
    if (!entries.length) { alert('Upiši barem jednu seriju (ponavljanja).'); return; }
    // Namjerno ne dira težine vježbi – njih mijenja samo korisnik.
    await db.put('workouts', { id: active.id, date: active.date, day: active.day, entries });
    localStorage.removeItem(KEY);
    render(c);
  });
}
