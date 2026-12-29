import { db } from '../db.js';
import { groupExercises, stackVariants } from '../logic/exercises.js';
import { lastResult, formatSets, cleanEntries, workoutDay, formatDuration, setProblem, invalidSets, plural, fillFromLast, countDone, countPlanned, workoutSeconds, formatMinutes } from '../logic/workouts.js';
import { needsBackup } from '../logic/backup.js';
import { beats, bestSet, bestFromWorkouts, newRecords } from '../logic/records.js';
import { formatKg, parseKg, kgText } from '../logic/weights.js';
import { suggestKg, fillSuggested } from '../logic/goals.js';
import { lastTrained, agoText } from '../logic/stats.js';
import { metaOf, metaButton, metaForm } from './meta.js';
import { openWorkout } from './workout-detail.js';
import { loadBody } from './body.js';
import { dailyAsExercises, dailyCategory, dayKey } from '../logic/daily.js';
import { CATEGORIES } from '../logic/exercises.js';
import { refreshGrid, getExercises, exerciseCard, stackCard, stackText, openIsland, segmented, groupedGrid, replayCascade, LABELS } from './exercises.js';
import { loadWorking, escapeHtml } from './weight-sheet.js';
import { openSheet, single } from './sheet.js';
import { confirmDialog, toast } from './dialog.js';
import { renderDaily, loadDaily, setGymDays } from './daily.js';
import { beginRest, resumeRest, stopRest } from './rest.js';
import { makeBackup, lastBackup, snoozeBackup, backupSnooze } from './settings.js';
import { haptic } from '../motion.js';

const KEY = 'activeWorkout';
let container;
const validCat = c => (CATEGORIES.includes(c) ? c : null);
let category = validCat(localStorage.getItem('workoutCategory')) ?? validCat(localStorage.getItem('lastCategory')) ?? 'push';
let timer = null;

const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' });
// Trening u tijeku je jedan objekt u memoriji: ponovno crtanje taba ne smije napraviti kopiju koja bi pregazila upis.
let memo = { raw: null, active: null };
function saveActive(active) {
  const raw = JSON.stringify(active);
  localStorage.setItem(KEY, raw);
  memo = { raw, active };
}
const doneSets = e => countDone(e.sets);
const hasReps = e => e.sets.some(s => parseInt(s.reps, 10) > 0); // i serije koje još nemaju ✓
const recordText = s => (s.kg ? `${formatKg(s.kg)} × ${s.reps}${s.unit ? ' s' : ''}` : s.unit ? `${s.reps} s` : `${s.reps} ${plural(s.reps, 'ponavljanje', 'ponavljanja', 'ponavljanja')}`);
const serija = n => plural(n, 'serija', 'serije', 'serija');
const vjezbi = n => `${n} ${plural(n, 'vježba', 'vježbe', 'vježbi')}`;

function loadActive() {
  const raw = localStorage.getItem(KEY);
  if (raw && raw === memo.raw) return memo.active;
  let a;
  try { a = JSON.parse(raw ?? 'null'); } catch { a = null; }
  if (!a || typeof a !== 'object' || !a.id) { localStorage.removeItem(KEY); return null; }
  if (Number.isNaN(Date.parse(a.date))) a.date = new Date().toISOString();
  if (!Array.isArray(a.entries)) a.entries = [];
  // stariji format (dan + sve vježbe unaprijed): zadrži samo vježbe sa serijama
  a.entries = a.entries.filter(e => e && e.exerciseId && Array.isArray(e.sets) && hasReps(e)).map(e => ({ ...e, category: e.category ?? a.day }));
  delete a.day; delete a.open;
  memo = { raw, active: a };
  return a;
}

export async function render(c) {
  container = c;
  clearInterval(timer);
  const active = loadActive();
  const workouts = (await db.getAll('workouts')).sort((a, b) => b.date.localeCompare(a.date));
  setGymDays(workouts);
  if (active) { resumeRest(); return renderActive(c, active); }
  stopRest();

  const [remind, all] = await Promise.all([backupDue(workouts), getExercises()]);
  const cats = new Map(all.filter(e => validCat(e.category)).map(e => [e.id, e.category]));
  const since = lastTrained(workouts, id => cats.get(id) ?? dailyCategory(id));
  const longest = Math.max(...Object.values(since).map(n => n ?? Infinity));
  c.innerHTML = `
    ${remind ? `<section class="backup-card glass">
      <div><strong>Vrijeme je za backup</strong><p>${lastBackup() ? 'Zadnji je stariji od mjesec dana.' : 'Još nema zabilježenog backupa.'} Podaci postoje samo na ovom mobitelu.</p></div>
      <div class="row-btns"><button class="btn ghost glass press" data-later>Kasnije</button><button class="btn primary press" data-backup-now>Napravi backup</button></div>
    </section>` : ''}
    <button class="start-btn press" data-start>
      <span class="start-icon"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      <span><strong>Započni trening</strong><small>Vježbe biraš usput, kako su mašine slobodne</small></span>
    </button>
    ${workouts.length ? `<div class="since">${CATEGORIES.map(k => `<div class="glass ${(since[k] ?? Infinity) === longest && longest > 0 ? 'longest' : ''}"><b>${LABELS[k]}</b><span>${agoText(since[k])}</span></div>`).join('')}</div>` : ''}
    <div data-daily></div>
    <h3 class="list-title">Povijest</h3>
    ${workouts.length ? '' : '<div class="empty-state glass"><strong>Još nema treninga</strong>Završeni treninzi pojavit će se ovdje.</div>'}
    <div class="list">${workouts.map((w, i) => `
      <button class="row glass press" data-id="${w.id}" style="--i:${Math.min(i, 12)}">
        <span class="row-tag">${LABELS[w.day] ?? ''}</span>
        <span class="row-main">${fmtDate(w.date)}</span>
        <span class="row-sub">${w.duration > 0 ? `${formatMinutes(w.duration)} · ` : ''}${w.entries.length} vj.</span>
      </button>`).join('')}</div>`;
  renderDaily(c.querySelector('[data-daily]'));
  const hideReminder = () => c.querySelector('.backup-card')?.remove();
  c.querySelector('[data-later]')?.addEventListener('click', () => { snoozeBackup(); hideReminder(); toast('Podsjetit ću te za tjedan dana'); });
  c.querySelector('[data-backup-now]')?.addEventListener('click', async () => { if (await makeBackup()) { hideReminder(); toast('Backup napravljen'); } });
  c.querySelector('[data-start]').addEventListener('click', () => {
    haptic(12);
    saveActive({ id: crypto.randomUUID(), date: new Date().toISOString(), entries: [] });
    replayCascade(c);
    render(c);
  });
  c.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
    const w = workouts.find(x => x.id === b.dataset.id);
    openWorkout(w, fmtDate(w.date), () => { render(container); refreshGrid(); });
  }));
}

async function backupDue(workouts) {
  const [weights, photos] = await Promise.all([db.getAll('weights'), db.getAll('photos')]);
  // početne težine iz popisa vježbi nisu korisnikov podatak
  const dates = [...workouts, ...photos, ...weights.filter(w => !String(w.id).startsWith('seed-'))].map(x => x.date).concat(Object.keys(loadDaily().log), loadBody().map(x => x.date));
  return needsBackup({ last: lastBackup(), snooze: backupSnooze(), firstData: dates.sort()[0] ?? null });
}

// ---------- trening u tijeku ----------
async function renderActive(c, active) {
  c.innerHTML = `
    <section class="live glass">
      <div class="live-top">
        <span class="live-dot"></span><span class="tag">TRENING U TIJEKU</span>
        <span class="live-time" data-time>${formatDuration(Date.now() - new Date(active.date))}</span>
      </div>
      <div class="live-sum" data-sum></div>
      <div class="row-btns">
        <button class="btn ghost glass press" data-cancel>Odustani</button>
        <button class="btn primary press" data-finish>Završi</button>
      </div>
    </section>
    <div data-seg></div>
    <div class="groups"></div>`;
  updateSummary(c, active);
  clearInterval(timer);
  timer = setInterval(() => {
    const t = c.querySelector('[data-time]');
    if (!t) { clearInterval(timer); return; }
    t.textContent = formatDuration(Date.now() - new Date(active.date));
  }, 1000);

  c.querySelector('[data-seg]').replaceWith(segmented(category, cat => {
    category = cat;
    localStorage.setItem('workoutCategory', cat);
    fillGrid(c, active, true);
  }));
  c.querySelector('[data-cancel]').addEventListener('click', async () => {
    if (!await confirmDialog('Odustati od treninga? Upisane serije se neće spremiti.', { ok: 'Odustani od treninga', cancel: 'Nastavi', danger: true })) return;
    localStorage.removeItem(KEY);
    stopRest();
    render(c);
  });
  c.querySelector('[data-finish]').addEventListener('click', () => finish(c, active));
  await fillGrid(c, active);
}

function updateSummary(c, active) {
  const ex = active.entries.filter(doneSets).length;
  const sets = active.entries.reduce((n, e) => n + doneSets(e), 0);
  c.querySelector('[data-sum]').textContent = ex
    ? `${vjezbi(ex)} · ${sets} ${serija(sets)}`
    : 'Dodirni vježbu koju radiš i upiši serije.';
}

/** Tab je iscrtan ispod otvorene ploče: osvježi kartice kad upis stane. */
let soon = null;
function fillGridSoon(c, active) {
  clearTimeout(soon);
  soon = setTimeout(() => { if (loadActive() === active && c.querySelector('.live')) { updateSummary(c, active); fillGrid(c, active); } }, 300);
}

async function fillGrid(c, active, animate = false) {
  const [all, workouts] = await Promise.all([getExercises(), db.getAll('workouts')]);
  const names = new Map(all.map(e => [e.id, e.name])); // vježba je usput mogla dobiti novo ime
  let renamed = false;
  for (const e of active.entries) { const name = names.get(e.exerciseId); if (name && name !== e.name) { e.name = name; renamed = true; } }
  if (renamed) saveActive(active);
  const el = c.querySelector('.groups');
  if (animate) replayCascade(el);
  const extra = dailyAsExercises(loadDaily(), dayKey()).filter(e => e.category === category);
  const groups = groupExercises(all, category).map(g => (g.group === 'Držanje' ? { ...g, group: 'Držanje – za kraj treninga' } : g));
  if (extra.length) groups.unshift({ group: 'Iz dnevnog izazova', items: extra });
  const paintSets = ({ card, pill }, exs, empty) => {
    const entries = active.entries.filter(e => exs.some(x => x.id === e.exerciseId));
    const n = entries.reduce((sum, e) => sum + doneSets(e), 0), planned = countPlanned(entries);
    card.classList.toggle('logged', n > 0);
    pill.className = `weight-pill glass press ${n || planned ? 'has' : 'empty'}`;
    pill.textContent = planned ? `${n} od ${n + planned}` : n ? `${n} ${serija(n)}` : empty;
  };
  const setCard = (ex, i, stack) => { // stack = kartica iz koje je otvoren izbor
    const made = exerciseCard(ex, i), { card, pill } = made;
    const paint = () => { paintSets(made, [ex], '+ Serija'); stack?.paint(); };
    paint();
    const open = e => { e.stopPropagation(); openSets(ex, active, workouts, () => {
      paint(); updateSummary(c, active);
      if (!(stack?.card ?? card).isConnected) fillGridSoon(c, active);
    }); };
    card.addEventListener('click', open);
    pill.addEventListener('click', open);
    return card;
  };
  groupedGrid(el, stackVariants(groups), (item, i) => {
    if (!item.variants) return setCard(item, i);
    const made = stackCard(item, i);
    const paint = () => paintSets(made, item.variants, stackText(item));
    paint();
    made.card.addEventListener('click', () => openIsland(item, (ex, k) => setCard(ex, k, { card: made.card, paint })));
    return made.card;
  });
}

/** Ploča za upis serija jedne vježbe. */
const openSets = single(async (ex, active, workouts, onChange) => {
  let entry = active.entries.find(e => e.exerciseId === ex.id);
  const unit = ex.unit === 's' ? { unit: 's' } : {};
  const work = await loadWorking(ex, workouts);
  entry = active.entries.find(e => e.exerciseId === ex.id); // dvostruki dodir dok se učitavalo
  if (!entry) {
    entry = { exerciseId: ex.id, name: ex.name, category: ex.category, sets: [{ reps: '', kg: kgText(work.start), ...unit }] };
    active.entries.push(entry);
  }
  const last = lastResult(workouts, ex.id);
  const record = bestFromWorkouts(workouts, ex.id);
  const touch = () => { active.lastAt = Date.now(); saveActive(active); }; // za trajanje ako se zaboravi "Završi"
  const box = document.createElement('div');
  box.className = 'sets-sheet';
  /** Ponavljanja koja vrijede dok se ništa ne upiše (blijedi broj): cilj izazova ili prošli put. */
  const guess = si => ex.target ?? last?.sets[si]?.reps ?? last?.sets.at(-1)?.reps ?? null;

  /** ✓ = serija odrađena: broji se, provjeri rekord i pokreni odmor. Ponovni dodir poništava. */
  const tickSet = (si, mark) => {
    const s = entry.sets[si];
    if (s.done) { s.done = false; s.planned = true; }
    else {
      if (guess(si) && String(s.reps).trim() === '') {
        s.reps = String(guess(si));
        box.querySelector(`input[data-s="${si}"][data-k="reps"]`).value = s.reps;
      }
      const problem = String(s.reps).trim() === '' ? 'reps' : setProblem(s);
      if (problem) {
        const inp = box.querySelector(`input[data-s="${si}"][data-k="${problem}"]`);
        inp.classList.add('invalid'); inp.focus();
        toast(problem === 'kg' ? 'Provjeri kilažu' : `Upiši ${ex.unit ? 'sekunde' : 'ponavljanja'}${String(s.reps).trim() ? ' kao cijeli broj' : ''}`);
        return;
      }
      s.done = true; s.planned = false;
      document.activeElement?.blur?.(); // sakrij tipkovnicu za vrijeme odmora
      haptic(12);
      const [now, ...others] = [s, ...entry.sets.filter(x => x !== s && x.done && !setProblem(x))].map(x => ({ reps: Number(x.reps), kg: parseKg(x.kg), ...unit }));
      if (record && beats(now, bestSet([record, ...others]))) toast(`Novi rekord 🏆 ${recordText(now)}`);
      beginRest();
    }
    mark(si); touch(); onChange();
  };

  const draw = toLast => {
    const up = last && suggestKg(last.sets, metaOf(ex.id).goal, ex.step);
    box.innerHTML = `
      <h3>${escapeHtml(ex.name)}</h3>
      ${work.max == null ? '' : `<div class="pair-info"><div><small>Počni s</small><b>${work.estimated ? '~' : ''}${formatKg(work.start)}</b></div><div><small>Max</small><b>${formatKg(work.max)}${work.reps ? ` × ${work.reps}` : ''}</b></div></div>`}
      <div class="last">${last ? `Zadnje: ${escapeHtml(formatSets(last.sets))}` : 'Prvi put'}${record ? `<br>Rekord: ${recordText(record)}` : ''}</div>
      ${metaButton(ex.id)}
      ${last ? `<div class="fill-btns" data-fills>
        <button class="btn ghost glass press" data-fill>${up ? 'Kao prošli put' : 'Popuni kao prošli put'}</button>
        ${up ? `<button class="btn primary press" data-fill-up>Probaj ${formatKg(up)} ↑</button>` : ''}
      </div>` : ''}
      <div class="set-grid"><span>#</span><span>${ex.unit === 's' ? 'Sekunde' : 'Ponavljanja'}</span><span>kg</span><span>✓</span><span></span>
      ${entry.sets.map((s, si) => `
        <span class="set-no">${si + 1}</span>
        <input class="field glass" inputmode="numeric" data-s="${si}" data-k="reps" aria-label="Ponavljanja, ${si + 1}. serija" value="${escapeHtml(s.reps)}" placeholder="${guess(si) ?? 0}">
        <input class="field glass" inputmode="decimal" data-s="${si}" data-k="kg" aria-label="Kilaža, ${si + 1}. serija" value="${escapeHtml(s.kg)}" placeholder="—">
        <button class="set-check press" data-tick="${si}" aria-label="${si + 1}. serija odrađena"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
        <button class="x press" data-rm="${si}" aria-label="Makni seriju">×</button>`).join('')}
      </div>
      <div class="row-btns">
        <button class="btn ghost glass press" data-add>+ Serija</button>
        <button class="btn primary press" data-done>Gotovo</button>
      </div>`;
    const mark = si => {
      const p = setProblem(entry.sets[si]);
      box.querySelectorAll(`input[data-s="${si}"]`).forEach(i => {
        i.classList.toggle('invalid', p === i.dataset.k);
        i.classList.toggle('planned', !!entry.sets[si].planned);
      });
      const tick = box.querySelector(`[data-tick="${si}"]`);
      tick.classList.toggle('on', !!entry.sets[si].done);
      tick.setAttribute('aria-pressed', String(!!entry.sets[si].done));
      const fill = box.querySelector('[data-fills]'); // samo dok ništa nije upisano, da ne prebriše
      if (fill) fill.hidden = entry.sets.some(s => String(s.reps).trim() !== '');
    };
    entry.sets.forEach((_, si) => mark(si));
    box.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
      const had = doneSets(entry);
      entry.sets[inp.dataset.s][inp.dataset.k] = inp.value;
      mark(inp.dataset.s);
      if (!had && doneSets(entry)) haptic(12);
      touch();
      onChange();
    }));
    box.querySelectorAll('.set-grid input').forEach(i => i.addEventListener('focus', () => i.select())); // novi broj odmah zamijeni stari
    box.querySelectorAll('[data-tick]').forEach(b => b.addEventListener('click', () => tickSet(Number(b.dataset.tick), mark)));
    const fillWith = sets => { entry.sets = sets; haptic(); saveActive(active); onChange(); draw(); };
    box.querySelector('[data-fill]')?.addEventListener('click', () => fillWith(fillFromLast(last.sets)));
    box.querySelector('[data-fill-up]')?.addEventListener('click', () => fillWith(fillSuggested(last.sets, metaOf(ex.id).goal, up)));
    box.querySelector('[data-meta]').addEventListener('click', () => metaForm(box, ex, () => draw()));
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      entry.sets.splice(Number(b.dataset.rm), 1);
      saveActive(active); onChange(); draw();
    }));
    box.querySelector('[data-add]').addEventListener('click', () => {
      const prev = entry.sets.at(-1);
      entry.sets.push({ reps: prev?.reps ?? '', kg: prev ? prev.kg : kgText(work.start), ...unit, ...((prev?.planned || prev?.done) && { planned: true }) });
      haptic();
      saveActive(active); onChange(); draw(true);
    });
    box.querySelector('[data-done]').addEventListener('click', () => sheet.close());
    if (toLast) { const grid = box.querySelector('.set-grid'); grid.scrollTop = grid.scrollHeight; }
  };
  draw();
  const sheet = openSheet(box, {
    // odmah, ne nakon animacije: brzo ponovno otvaranje iste vježbe inače bi radilo na odbačenom unosu
    onClosing: () => {
      // vježba bez ijedne upisane serije ne ostaje u treningu
      entry.sets = entry.sets.filter(s => s.reps !== '' || s.kg !== '');
      if (!hasReps(entry)) active.entries.splice(active.entries.indexOf(entry), 1);
      saveActive(active);
      onChange();
    },
  });
});

const finish = single(async (c, active) => {
  const bad = invalidSets(active.entries);
  if (bad) { toast(bad === 1 ? 'Jedna serija nije ispravno upisana (crveno)' : `Neispravno upisanih serija: ${bad} (crveno)`); return; }
  const entries = cleanEntries(active.entries);
  const planned = countPlanned(active.entries);
  if (!entries.length) { toast(planned ? 'Označi ✓ na odrađenim serijama' : 'Upiši barem jednu seriju'); return; }
  const day = workoutDay(active.entries.filter(e => entries.some(x => x.exerciseId === e.exerciseId)));
  const missing = dailyAsExercises(loadDaily(), dayKey()).filter(e => e.category === day && !entries.some(x => x.exerciseId === e.id)).map(e => e.name);
  const daily = missing.length ? ` Iz dnevnog izazova još nije upisano: ${missing.join(', ')}.` : '';
  const skipped = planned ? ` Bez ✓ i neće se spremiti: ${planned} ${serija(planned)}.` : '';
  if (!await confirmDialog(`Završiti trening? Sprema se: ${vjezbi(entries.length)}.${skipped}${daily}`, { ok: 'Završi' })) return;
  // Početna i max težina izvode se iz ovog treninga (logic/working.js).
  const records = newRecords(entries, (await db.getAll('workouts')).filter(w => w.id !== active.id));
  const duration = workoutSeconds(active);
  await db.put('workouts', { id: active.id, date: active.date, day, entries, ...(duration && { duration }) });
  localStorage.removeItem(KEY);
  haptic([12, 60, 18]);
  stopRest();
  toast(records.length ? `Trening spremljen 🏆 ${records.length} ${plural(records.length, 'rekord', 'rekorda', 'rekorda')}` : 'Trening spremljen 💪');
  refreshGrid();
  render(c);
});
