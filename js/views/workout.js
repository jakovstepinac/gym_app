import { db } from '../db.js';
import { CATEGORIES, sortExercises } from '../logic/exercises.js';
import { currentKg } from '../logic/weights.js';
import { formatSets, planEntries, entryFor, cleanEntries } from '../logic/workouts.js';
import { getExercises } from './exercises.js';
import { getWeights, escapeHtml } from './weight-sheet.js';
import { openSheet } from './sheet.js';
import { backStack } from '../back.js';
import { haptic } from '../motion.js';

const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
const KEY = 'activeWorkout';
let container;

const loadActive = () => {
  const a = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  // stari format (prije v3): unosi bez "last" – i dalje rade
  return a;
};
const saveActive = w => localStorage.setItem(KEY, JSON.stringify(w));
const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });

export async function render(c) {
  container = c;
  const active = loadActive();
  if (active) return renderActive(c, active);
  cleanup();
  const workouts = (await db.getAll('workouts')).sort((a, b) => b.date.localeCompare(a.date));
  c.innerHTML = `
    <div class="start-days">
      ${CATEGORIES.map((k, i) => `<button class="day-btn glass press" data-day="${k}" style="--i:${i}"><span>${LABELS[k]}</span><small>Započni</small></button>`).join('')}
    </div>
    <h3 class="list-title">Povijest</h3>
    ${workouts.length ? '' : '<div class="empty-state glass"><strong>Još nema treninga</strong>Završeni treninzi pojavit će se ovdje.</div>'}
    <div class="list">${workouts.map((w, i) => `
      <button class="row glass press" data-id="${w.id}" style="--i:${Math.min(i, 12)}">
        <span class="row-tag">${LABELS[w.day] ?? ''}</span>
        <span class="row-main">${fmtDate(w.date)}</span>
        <span class="row-sub">${w.entries.length} vj.</span>
      </button>`).join('')}</div>`;
  c.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => startWorkout(b.dataset.day)));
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

async function startWorkout(day) {
  const [exercises, workouts] = await Promise.all([getExercises(), db.getAll('workouts')]);
  const active = { id: crypto.randomUUID(), date: new Date().toISOString(), day, open: null, entries: planEntries(exercises, day, workouts) };
  saveActive(active);
  render(container);
}

/** Bilo koja vježba koja još nije u treningu (svi dani). */
function pickExtra(all, exclude) {
  return new Promise(resolve => {
    let result = null;
    const box = document.createElement('div');
    box.innerHTML = `<h3>Dodaj vježbu</h3>
      <div class="pick-list">${CATEGORIES.map(cat => {
        const list = sortExercises(all.filter(e => e.category === cat && !exclude.includes(e.id)));
        return list.length ? `<div class="pick-cat">${LABELS[cat]}</div>` + list.map(e =>
          `<button class="pick glass press" data-id="${e.id}"><span>${escapeHtml(e.name)}</span></button>`).join('') : '';
      }).join('') || '<p style="color:var(--muted)">Sve vježbe su već u treningu.</p>'}</div>`;
    const sheet = openSheet(box, { onClose: () => resolve(result) });
    box.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
      result = all.find(e => e.id === b.dataset.id);
      sheet.close();
    }));
  });
}

const doneSets = e => e.sets.filter(s => parseInt(s.reps, 10) > 0).length;

// Otvorena vježba ima svoj zapis za back gumb: back je zatvori, a ti ostaješ u treningu.
let entryRelease = null;
function syncBack(active) {
  if (active.open != null && !entryRelease) {
    entryRelease = backStack.push(() => {
      entryRelease = null;
      const a = loadActive();
      if (!a || !container?.isConnected) return;
      a.open = null;
      saveActive(a);
      renderActive(container, a);
    });
  } else if (active.open == null && entryRelease) {
    entryRelease();
    entryRelease = null;
  }
}
/** Pri odlasku s taba Trening makni zapis otvorene vježbe iz povijesti. */
export function cleanup() { entryRelease?.(); entryRelease = null; }

async function openEntry(active, ei) {
  const e = active.entries[ei];
  if (active.open === ei) { active.open = null; return; }
  active.open = ei;
  haptic();
  if (!e.sets.length) {
    const kg = currentKg(await getWeights(e.exerciseId));
    e.sets.push({ reps: '', kg: kg == null ? '' : String(kg) });
  }
}

function renderActive(c, active) {
  syncBack(active);
  const done = active.entries.filter(doneSets).length;
  let lastGroup;
  c.innerHTML = `
    <div class="active-head">
      <span class="tag">${LABELS[active.day]} TRENING</span>
      <span class="row-sub">${done}/${active.entries.length} vj. · ${fmtDate(active.date)}</span>
    </div>
    <p class="hint">Dodirni vježbu koju radiš. Preskočene se ne spremaju.</p>
    ${active.entries.map((e, ei) => {
      const head = e.group && e.group !== lastGroup ? `<h3 class="group-title">${escapeHtml(e.group)}</h3>` : '';
      lastGroup = e.group;
      const n = doneSets(e), isOpen = active.open === ei;
      return `${head}<section class="entry glass ${isOpen ? 'open' : ''} ${n ? 'done' : ''}" style="--i:${Math.min(ei, 12)}">
        <button class="entry-head press" data-toggle="${ei}">
          <span class="entry-check">${n ? '✓' : ''}</span>
          <span class="entry-name"><strong>${escapeHtml(e.name)}</strong>
            <small>${n ? `${n} ${n === 1 ? 'serija' : 'serije'}` : (e.last ? `Zadnje: ${escapeHtml(e.last)}` : 'Prvi put')}</small></span>
          <svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        ${isOpen ? `<div class="entry-body">
          ${e.last ? `<div class="last">Zadnje: ${escapeHtml(e.last)}</div>` : ''}
          <div class="set-grid"><span>#</span><span>Ponavljanja</span><span>kg</span><span></span>
          ${e.sets.map((s, si) => `
            <span class="set-no">${si + 1}</span>
            <input class="field glass" inputmode="numeric" data-e="${ei}" data-s="${si}" data-k="reps" value="${escapeHtml(s.reps)}" placeholder="0">
            <input class="field glass" inputmode="decimal" data-e="${ei}" data-s="${si}" data-k="kg" value="${escapeHtml(s.kg)}" placeholder="—">
            <button class="x press" data-rm-set="${ei}:${si}" aria-label="Makni seriju">×</button>`).join('')}
          </div>
          <button class="btn ghost glass press small" data-add-set="${ei}">+ Serija</button>
        </div>` : ''}
      </section>`;
    }).join('')}
    <button class="btn ghost glass press" data-add-ex style="width:100%;margin-top:4px">+ Vježba</button>
    <div class="row-btns"><button class="btn danger glass press" data-cancel>Odustani</button><button class="btn primary press" data-finish>Završi</button></div>`;

  const rerender = () => { saveActive(active); renderActive(c, active); };

  c.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', async () => {
    await openEntry(active, Number(b.dataset.toggle));
    rerender();
    const open = c.querySelector('.entry.open');
    if (open) {
      open.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const first = open.querySelector('input[data-k=reps]');
      if (first && !first.value) first.focus({ preventScroll: true });
    }
  }));
  c.querySelectorAll('input[data-k]').forEach(inp => inp.addEventListener('input', () => {
    active.entries[inp.dataset.e].sets[inp.dataset.s][inp.dataset.k] = inp.value;
    saveActive(active);
    // osvježi samo oznaku gotovo/broj serija u zaglavlju, bez ponovnog crtanja (tipkovnica ostaje otvorena)
    const e = active.entries[inp.dataset.e], n = doneSets(e);
    const sec = inp.closest('.entry');
    if (n > 0 && !sec.classList.contains('done')) haptic(12);
    sec.classList.toggle('done', n > 0);
    sec.querySelector('.entry-check').textContent = n ? '✓' : '';
    sec.querySelector('.entry-name small').textContent = n ? `${n} ${n === 1 ? 'serija' : 'serije'}` : (e.last ? `Zadnje: ${e.last}` : 'Prvi put');
    c.querySelector('.active-head .row-sub').textContent = `${active.entries.filter(doneSets).length}/${active.entries.length} vj. · ${fmtDate(active.date)}`;
  }));
  c.querySelectorAll('[data-add-set]').forEach(b => b.addEventListener('click', () => {
    const sets = active.entries[b.dataset.addSet].sets;
    sets.push({ reps: sets.at(-1)?.reps ?? '', kg: sets.at(-1)?.kg ?? '' });
    rerender();
  }));
  c.querySelectorAll('[data-rm-set]').forEach(b => b.addEventListener('click', () => {
    const [ei, si] = b.dataset.rmSet.split(':').map(Number);
    active.entries[ei].sets.splice(si, 1);
    rerender();
  }));
  c.querySelector('[data-add-ex]').addEventListener('click', async () => {
    const all = await getExercises();
    const ex = await pickExtra(all, active.entries.map(e => e.exerciseId));
    if (!ex) return;
    active.entries.push(entryFor(ex, await db.getAll('workouts')));
    await openEntry(active, active.entries.length - 1);
    rerender();
    c.querySelector('.entry.open')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  c.querySelector('[data-cancel]').addEventListener('click', () => {
    if (!confirm('Odustati od treninga? Upisane serije se neće spremiti.')) return;
    localStorage.removeItem(KEY);
    render(c);
  });
  c.querySelector('[data-finish]').addEventListener('click', async () => {
    const entries = cleanEntries(active.entries);
    if (!entries.length) { alert('Upiši barem jednu seriju (ponavljanja).'); return; }
    // Namjerno ne dira težine vježbi – njih mijenja samo korisnik.
    await db.put('workouts', { id: active.id, date: active.date, day: active.day, entries });
    localStorage.removeItem(KEY);
    haptic([12, 60, 18]);
    render(c);
  });
}
