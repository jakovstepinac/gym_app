import { db } from '../db.js';
import { groupExercises } from '../logic/exercises.js';
import { lastResult, formatSets, cleanEntries, workoutDay, formatDuration, setProblem, invalidSets, plural, fillFromLast, countDone, countPlanned, workoutSeconds, formatMinutes } from '../logic/workouts.js';
import { needsBackup } from '../logic/backup.js';
import { beats, bestSet, bestFromWorkouts, newRecords } from '../logic/records.js';
import { formatKg, parseKg } from '../logic/weights.js';
import { suggestKg, fillSuggested } from '../logic/goals.js';
import { lastTrained, agoText } from '../logic/stats.js';
import { metaOf, metaButton, metaForm } from './meta.js';
import { openWorkout } from './workout-detail.js';
import { loadBody, renderBody } from './body.js';
import { setPicker, bindCell, snapReps, kgText } from './picker.js';
import { dailyAsExercises, dailyCategory, dayKey } from '../logic/daily.js';
import { CATEGORIES } from '../logic/exercises.js';
import { refreshGrid, getExercises, exerciseCard, segmented, groupedGrid, replayCascade, LABELS } from './exercises.js';
import { loadWorking, escapeHtml } from './weight-sheet.js';
import { openSheet } from './sheet.js';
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
const saveActive = w => localStorage.setItem(KEY, JSON.stringify(w));
const doneSets = e => countDone(e.sets);
const hasReps = e => e.sets.some(s => parseInt(s.reps, 10) > 0); // i serije koje još nemaju ✓
const recordText = s => (s.kg ? `${formatKg(s.kg)} × ${s.reps}${s.unit ? ' s' : ''}` : s.unit ? `${s.reps} s` : `${s.reps} ${plural(s.reps, 'ponavljanje', 'ponavljanja', 'ponavljanja')}`);
const serija = n => plural(n, 'serija', 'serije', 'serija');
const vjezbi = n => `${n} ${plural(n, 'vježba', 'vježbe', 'vježbi')}`;

function loadActive() {
  let a;
  try { a = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { a = null; }
  if (!a || typeof a !== 'object' || !a.id) { localStorage.removeItem(KEY); return null; }
  if (Number.isNaN(Date.parse(a.date))) a.date = new Date().toISOString();
  if (!Array.isArray(a.entries)) a.entries = [];
  // stariji format (dan + sve vježbe unaprijed): zadrži samo vježbe sa serijama
  a.entries = a.entries.filter(e => e && e.exerciseId && Array.isArray(e.sets) && hasReps(e)).map(e => ({ ...e, category: e.category ?? a.day }));
  delete a.day; delete a.open;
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
  const cats = new Map(all.map(e => [e.id, e.category]));
  const since = lastTrained(workouts, id => cats.get(id) ?? dailyCategory(id));
  const longest = Math.max(...Object.values(since).map(n => n ?? Infinity));
  c.innerHTML = `
    ${remind ? `<section class="backup-card glass">
      <div><strong>Vrijeme je za backup</strong><p>${lastBackup() ? 'Zadnji si napravio prije više od mjesec dana.' : 'Još nema zabilježenog backupa.'} Podaci postoje samo na ovom mobitelu.</p></div>
      <div class="row-btns"><button class="btn ghost glass press" data-later>Kasnije</button><button class="btn primary press" data-backup-now>Napravi backup</button></div>
    </section>` : ''}
    <button class="start-btn press" data-start>
      <span class="start-icon"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      <span><strong>Započni trening</strong><small>Vježbe biraš usput, kako su mašine slobodne</small></span>
    </button>
    ${workouts.length ? `<div class="since">${CATEGORIES.map(k => `<div class="glass ${(since[k] ?? Infinity) === longest && longest > 0 ? 'longest' : ''}"><b>${LABELS[k]}</b><span>${agoText(since[k])}</span></div>`).join('')}</div>` : ''}
    <div data-daily></div>
    <div data-body-slot style="margin-top:14px"></div>
    <h3 class="list-title">Povijest</h3>
    ${workouts.length ? '' : '<div class="empty-state glass"><strong>Još nema treninga</strong>Završeni treninzi pojavit će se ovdje.</div>'}
    <div class="list">${workouts.map((w, i) => `
      <button class="row glass press" data-id="${w.id}" style="--i:${Math.min(i, 12)}">
        <span class="row-tag">${LABELS[w.day] ?? ''}</span>
        <span class="row-main">${fmtDate(w.date)}</span>
        <span class="row-sub">${w.duration > 0 ? `${formatMinutes(w.duration)} · ` : ''}${w.entries.length} vj.</span>
      </button>`).join('')}</div>`;
  renderDaily(c.querySelector('[data-daily]'));
  renderBody(c.querySelector('[data-body-slot]'), { compact: true });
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

async function fillGrid(c, active, animate = false) {
  const [all, workouts] = await Promise.all([getExercises(), db.getAll('workouts')]);
  const el = c.querySelector('.groups');
  if (animate) replayCascade(el);
  const tip = holdTip(all, workouts);
  const extra = dailyAsExercises(loadDaily(), dayKey()).filter(e => e.category === category);
  const groups = groupExercises(all, category).map(g => (g.group === 'Držanje' ? { ...g, group: 'Držanje – za kraj treninga' } : g));
  if (extra.length) groups.unshift({ group: 'Iz dnevnog izazova', items: extra });
  groupedGrid(el, groups, (ex, i) => {
    const { card, pill } = exerciseCard(ex, i);
    if (ex.id === tip) card.classList.add('tip');
    const paint = () => {
      const entry = active.entries.find(e => e.exerciseId === ex.id);
      const n = entry ? doneSets(entry) : 0;
      card.classList.toggle('logged', n > 0);
      const planned = entry ? countPlanned([entry]) : 0;
      pill.className = `weight-pill glass press ${n || planned ? 'has' : 'empty'}`;
      pill.textContent = planned ? `${n} od ${n + planned}` : n ? `${n} ${serija(n)}` : '+ Serija';
    };
    paint();
    const open = e => { e.stopPropagation(); openSets(ex, active, workouts, () => { paint(); updateSummary(c, active); }); };
    card.addEventListener('click', open);
    pill.addEventListener('click', open);
    return card;
  });
}

/** Prijedlog vježbe za držanje: ona koja se u ovoj skupini najduže nije radila. */
function holdTip(all, workouts) {
  const last = id => workouts.reduce((d, w) => (w.date > d && w.entries.some(e => e.exerciseId === id) ? w.date : d), '');
  return all.filter(e => e.group === 'Držanje' && e.category === category)
    .sort((a, b) => last(a.id).localeCompare(last(b.id)))[0]?.id;
}

/** Ploča za upis serija jedne vježbe. */
async function openSets(ex, active, workouts, onChange) {
  let entry = active.entries.find(e => e.exerciseId === ex.id);
  const unit = ex.unit === 's' ? { unit: 's' } : {};
  const work = await loadWorking(ex.id, workouts);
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
  let cur = 0; // serija koja je u biraču
  const picker = setPicker((k, text) => {
    const inp = box.querySelector(`input[data-s="${cur}"][data-k="${k}"]`);
    if (!inp || inp.value === text) return;
    inp.value = text;
    inp.dispatchEvent(new Event('input'));
  });
  /** Broj koji birač nudi dok ponavljanja nisu upisana: cilj izazova, prošli put ili 10. */
  const guess = si => snapReps(ex.target ?? last?.sets[si]?.reps ?? last?.sets.at(-1)?.reps ?? (ex.unit ? 30 : 10), ex.unit);
  const showSet = () => {
    const s = entry.sets[cur];
    picker.show({ ...s, reps: String(s.reps).trim() || guess(cur) }, cur + 1);
  };
  const select = si => {
    cur = si;
    box.querySelectorAll('.set-grid .field').forEach(i => { i.classList.toggle('sel', Number(i.dataset.s) === si); i.classList.remove('cell'); });
    picker.el.hidden = !entry.sets.length;
    if (!entry.sets.length) return;
    showSet();
    const grid = box.querySelector('.set-grid'), row = box.querySelector(`[data-tick="${si}"]`);
    const a = grid.getBoundingClientRect(), b = row.getBoundingClientRect();
    if (b.bottom > a.bottom) grid.scrollTop += b.bottom - a.bottom + 4; else if (b.top < a.top) grid.scrollTop -= a.top - b.top + 4;
  };

  /** ✓ = serija odrađena: broji se, provjeri rekord i pokreni odmor. Ponovni dodir poništava. */
  const tickSet = (si, mark) => {
    const s = entry.sets[si];
    if (s.done) { s.done = false; s.planned = true; }
    else {
      if (String(s.reps).trim() === '') { // bez upisa vrijedi broj koji birač pokazuje
        s.reps = guess(si);
        box.querySelector(`input[data-s="${si}"][data-k="reps"]`).value = s.reps;
      }
      const problem = setProblem(s);
      if (problem) {
        const inp = box.querySelector(`input[data-s="${si}"][data-k="${problem}"]`);
        inp.classList.add('invalid'); select(si);
        toast(problem === 'reps' ? 'Provjeri ponavljanja' : 'Provjeri kilažu');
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
    const next = s.done ? entry.sets.findIndex((x, i) => i > si && !x.done) : si;
    select(next < 0 ? si : next);
  };

  const draw = (at = Math.max(0, entry.sets.findIndex(s => !s.done))) => {
    const up = last && suggestKg(last.sets, metaOf(ex.id).goal);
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
        <input class="field glass" inputmode="numeric" data-s="${si}" data-k="reps" aria-label="Ponavljanja, ${si + 1}. serija" value="${escapeHtml(s.reps)}" placeholder="${guess(si)}">
        <input class="field glass" inputmode="decimal" data-s="${si}" data-k="kg" aria-label="Kilaža, ${si + 1}. serija" value="${escapeHtml(s.kg)}" placeholder="—">
        <button class="set-check press" data-tick="${si}" aria-label="${si + 1}. serija odrađena"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
        <button class="x press" data-rm="${si}" aria-label="Makni seriju">×</button>`).join('')}
      </div>
      <div data-picker></div>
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
      if (document.activeElement === inp && Number(inp.dataset.s) === cur) showSet(); // upis tipkovnicom
    }));
    box.querySelector('[data-picker]').append(picker.el);
    box.querySelectorAll('.set-grid input').forEach(i => bindCell(i, () => select(Number(i.dataset.s))));
    box.querySelectorAll('[data-tick]').forEach(b => b.addEventListener('click', () => tickSet(Number(b.dataset.tick), mark)));
    const fillWith = sets => { entry.sets = sets; haptic(); saveActive(active); onChange(); draw(); };
    box.querySelector('[data-fill]')?.addEventListener('click', () => fillWith(fillFromLast(last.sets)));
    box.querySelector('[data-fill-up]')?.addEventListener('click', () => fillWith(fillSuggested(last.sets, metaOf(ex.id).goal, up)));
    box.querySelector('[data-meta]').addEventListener('click', () => metaForm(box, ex, () => draw(cur)));
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      entry.sets.splice(Number(b.dataset.rm), 1);
      saveActive(active); onChange(); draw(Math.max(0, Math.min(cur, entry.sets.length - 1)));
    }));
    box.querySelector('[data-add]').addEventListener('click', () => {
      const prev = entry.sets.at(-1);
      entry.sets.push({ reps: prev?.reps ?? '', kg: prev ? prev.kg : kgText(work.start), ...unit, ...(prev?.planned && { planned: true }) });
      haptic();
      saveActive(active); onChange(); draw(entry.sets.length - 1);
    });
    box.querySelector('[data-done]').addEventListener('click', () => sheet.close());
    if (box.isConnected) select(at);
  };
  draw();
  const sheet = openSheet(box, {
    onClose: () => {
      // vježba bez ijedne upisane serije ne ostaje u treningu
      entry.sets = entry.sets.filter(s => s.reps !== '' || s.kg !== '');
      if (!hasReps(entry)) active.entries.splice(active.entries.indexOf(entry), 1);
      saveActive(active);
      onChange();
    },
  });
  select(Math.max(0, entry.sets.findIndex(s => !s.done)));
}

async function finish(c, active) {
  const bad = invalidSets(active.entries);
  if (bad) { toast(bad === 1 ? 'Jedna serija nije ispravno upisana (crveno)' : `Neispravno upisanih serija: ${bad} (crveno)`); return; }
  const entries = cleanEntries(active.entries);
  const planned = countPlanned(active.entries);
  if (!entries.length) { toast(planned ? 'Označi ✓ na serijama koje si odradio' : 'Upiši barem jednu seriju'); return; }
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
}
