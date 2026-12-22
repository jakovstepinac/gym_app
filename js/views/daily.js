// Kartica dnevnog izazova (doma): odabrane vježbe -> streak.
import { gymDays, CATALOG, dayKey, addDays, completeDays, idsOn, setPlan, streak, restedDays, week, parseTarget, formatTarget, formatSeconds, normalizeDaily, toggleDone, normalizeTimer, timerLeft } from '../logic/daily.js';
import { plural } from '../logic/workouts.js';
import { POSES } from '../anim/poses.js';
import { drawStickman, animateStickman } from '../anim/stickman.js';
import { openSheet } from './sheet.js';
import { toast, confirmDialog } from './dialog.js';
import { haptic } from '../motion.js';
import { primeSound, ping } from '../sound.js';

export const DAILY_KEY = 'daily';
const TIMER_KEY = 'dailyTimer';
const exOf = id => CATALOG.find(d => d.id === id);
const NS = 'http://www.w3.org/2000/svg';
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5-2.7 6.6C7.7 10.3 6 12.1 6 15a6 6 0 0 0 12 0c0-2.6-1.3-4.6-2.6-6 .1 1.6-.5 3-1.7 3.6.4-3.4-.6-7.6-1.7-10.6z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function loadDaily() {
  try { return normalizeDaily(JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null')); } catch { return normalizeDaily(null); }
}
const saveDaily = d => localStorage.setItem(DAILY_KEY, JSON.stringify(d));
// izrez crteža: tijelo na podu je široko i nisko, zgib uzak i visok
const CROP = { sklekovi: '0 56 100 42', plank: '0 62 100 36', zgibovi: '12 0 76 98', trbusnjaci: '6 60 88 37', cucnjevi: '10 12 80 86', 'iskoraci': '10 12 80 86' };
const FRAME = { sklekovi: 0, plank: 0 }; // ostale su prepoznatljivije u završnom položaju
const dana = n => `${n} ${plural(n, 'dan', 'dana', 'dana')}`;

let gym = new Set(); // dani s treningom, iz baze
export const setGymDays = workouts => { gym = gymDays(workouts); };
const doneDays = data => new Set([...completeDays(data.log, k => idsOn(data, k)), ...gym]);

function icon(id) {
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('daily-icon');
  drawStickman(svg, POSES[exOf(id).anim], FRAME[id] ?? 1);
  svg.setAttribute('viewBox', CROP[id]);
  return svg;
}

/** Nacrtaj karticu u el (zamjenjuje sadržaj). */
export function renderDaily(el, { just } = {}) {
  const data = loadDaily();
  const today = dayKey();
  const doneToday = data.log[today] ?? [];
  const ids = idsOn(data, today);
  const days = doneDays(data);
  const s = streak(days, today, data);
  const rested = data.restDay ? restedDays(days, today) : new Set();
  const left = ids.filter(id => !doneToday.includes(id)).length;
  const canRest = data.restDay && streak(days, addDays(today, 1), data).current > 0;
  const trained = gym.has(today); // na dan treninga izazov se preskače
  const msg = trained ? 'Trening je odrađen – izazov se danas preskače, a streak raste.'
    : s.todayDone ? 'Dan odrađen! Vidimo se sutra.'
    : s.current && canRest ? `Još ${left} za danas · smiješ i odmoriti, streak ostaje`
    : s.current ? `Odradi danas da streak ne pukne · još ${left}`
    : 'Odradi sve vježbe i kreni sa streakom.';

  el.innerHTML = `
    <section class="daily glass ${s.todayDone ? 'is-done' : ''}">
      <div class="daily-top">
        <span class="daily-flame">${FLAME}</span>
        <div class="daily-count">
          <strong>${s.current}</strong>
          <span>${plural(s.current, 'dan', 'dana', 'dana')} zaredom</span>
          <small>Dnevni izazov · najbolje ${dana(s.best)}</small>
        </div>
        <button class="daily-edit press" data-edit aria-label="Uredi ciljeve">
          <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>
        </button>
      </div>
      <div class="daily-week">${week(days, today).map(d => `
        <span class="${d.done ? 'done' : ''} ${d.isToday ? 'today' : ''} ${d.future ? 'future' : ''} ${rested.has(d.key) ? 'rest' : ''}"><i></i>${d.label}</span>`).join('')}
      </div>
      <div class="daily-list"></div>
      <p class="daily-msg">${msg}</p>
    </section>`;

  const list = el.querySelector('.daily-list');
  for (const ex of trained ? [] : ids.map(exOf)) {
    const done = doneToday.includes(ex.id);
    const row = document.createElement('button');
    row.className = `daily-row press ${done ? 'done' : ''} ${just === ex.id ? 'just' : ''}`;
    row.setAttribute('aria-pressed', String(done));
    row.innerHTML = `
      <span class="daily-name">${ex.name}<small>${formatTarget(ex, data.targets[ex.id])}</small></span>
      <span class="daily-check">${ex.unit === 's' && !done ? '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>' : CHECK}</span>`;
    row.prepend(icon(ex.id));
    row.addEventListener('click', () => {
      if (ex.unit === 's' && !done) openTimer({ id: ex.id, day: today, total: data.targets[ex.id], left: data.targets[ex.id] * 1000, startedAt: null });
      else mark(ex.id);
    });
    list.append(row);
  }
  el.querySelector('[data-edit]').addEventListener('click', () => openTargets(el));
}

/** Označi / odznači vježbu za danas; only = samo označi (štoperica). */
function mark(id, only = false) {
  const data = loadDaily();
  const today = dayKey();
  if (only && data.log[today]?.includes(id)) return;
  const before = streak(doneDays(data), today, data);
  data.log = toggleDone(data.log, today, id);
  saveDaily(data);
  const after = streak(doneDays(data), today, data);
  const el = document.querySelector('[data-daily]'); // nema je dok traje trening
  if (el) renderDaily(el, { just: id });
  if (!before.todayDone && after.todayDone) {
    haptic([15, 60, 25]);
    el?.querySelector('.daily')?.classList.add('celebrate');
    toast(`Dan odrađen 🔥 ${dana(after.current)} zaredom`);
  } else haptic(10);
}

/** Nakon ponovnog otvaranja aplikacije: nastavi štopericu ili pitaj je li odrađena do kraja. */
export async function resumeTimer() {
  let t = null;
  try { t = normalizeTimer(JSON.parse(localStorage.getItem(TIMER_KEY) ?? 'null'), dayKey()); } catch {}
  if (!t) { localStorage.removeItem(TIMER_KEY); return; }
  if (timerLeft(t) > 0) { openTimer(t); return; }
  localStorage.removeItem(TIMER_KEY);
  const { name } = exOf(t.id);
  if (await confirmDialog(`${name}: vrijeme je isteklo dok je aplikacija bila zatvorena. Je li odrađeno do kraja?`, { ok: 'Je', cancel: 'Nije' })) mark(t.id, true);
}

/** Štoperica (plank): odbrojava, na kraju vibrira i označi vježbu. Stanje se sprema pa preživi zatvaranje. */
function openTimer(state) {
  const ex = exOf(state.id);
  const box = document.createElement('div');
  box.className = 'timer-sheet';
  box.innerHTML = `
    <h3>${ex.name}</h3>
    <svg class="timer-anim"></svg>
    <div class="timer-time" data-time></div>
    <div class="timer-bar"><i data-bar></i></div>
    <div class="row-btns">
      <button class="btn ghost glass press" data-skip>Već odrađeno</button>
      <button class="btn primary press" data-go></button>
    </div>`;
  const animEl = box.querySelector('.timer-anim');
  const stopAnim = animateStickman(animEl, POSES[ex.anim], 3000);
  animEl.setAttribute('viewBox', CROP[ex.id]);
  const timeEl = box.querySelector('[data-time]'), bar = box.querySelector('[data-bar]'), go = box.querySelector('[data-go]');
  let tick = null, lock = null, over = false;

  const paint = () => {
    if (over) return;
    const ms = timerLeft(state);
    timeEl.textContent = formatSeconds(Math.ceil(ms / 1000));
    bar.style.transform = `scaleX(${1 - ms / (state.total * 1000)})`;
    go.textContent = state.startedAt ? 'Pauza' : ms < state.total * 1000 ? 'Nastavi' : 'Kreni';
    box.classList.toggle('running', !!state.startedAt);
    if (state.startedAt && ms <= 0) finish();
  };
  const stop = () => { clearInterval(tick); tick = null; lock?.release().catch(() => {}); lock = null; };
  const end = () => { over = true; stop(); localStorage.removeItem(TIMER_KEY); };
  const run = async () => {
    clearInterval(tick);
    tick = setInterval(paint, 200);
    try { // ekran se ne gasi dok traje
      const got = await navigator.wakeLock?.request('screen');
      if (over || !state.startedAt) got?.release().catch(() => {}); else lock = got;
    } catch {}
  };
  const finish = () => {
    end();
    navigator.vibrate?.([200, 100, 200]);
    ping();
    timeEl.textContent = 'Gotovo!';
    box.classList.add('finished');
    mark(state.id, true);
    setTimeout(() => sheet.close(), 900);
  };
  go.addEventListener('click', () => {
    if (over) return;
    primeSound();
    if (state.startedAt) { state = { ...state, left: timerLeft(state), startedAt: null }; stop(); }
    else { state = { ...state, startedAt: Date.now() }; haptic(12); run(); }
    localStorage.setItem(TIMER_KEY, JSON.stringify(state));
    paint();
  });
  box.querySelector('[data-skip]').addEventListener('click', () => { if (!over) { end(); mark(state.id, true); sheet.close(); } });
  const sheet = openSheet(box, { onClose: () => { if (!over) end(); stopAnim(); } });
  paint();
  if (state.startedAt) run();
}

/** Ploča: koje vježbe, koliki cilj, slobodan dan. */
function openTargets(el) {
  const data = loadDaily();
  const today = dayKey();
  const chosen = new Set(idsOn(data, today));
  const box = document.createElement('div');
  const check = (attr, on, label) => `<button class="set-check press ${on ? 'on' : ''}" ${attr} aria-pressed="${on}" aria-label="${label}">${CHECK}</button>`;
  box.innerHTML = `
    <h3>Dnevni izazov</h3>
    <p class="sheet-note">Odaberi vježbe i cilj. Dan se računa kad odradiš sve odabrane.</p>
    <div class="sheet-scroll">${CATALOG.map(ex => `
      <div class="target-row" data-row="${ex.id}">
        ${check(`data-pick="${ex.id}"`, chosen.has(ex.id), ex.name)}
        <span>${ex.name}<small>${ex.unit === 's' ? 'sekunde ili 1:30' : 'ponavljanja'}</small></span>
        <input class="field glass" data-id="${ex.id}" aria-label="${ex.name}, cilj" inputmode="${ex.unit === 's' ? 'text' : 'numeric'}" value="${ex.unit === 's' && data.targets[ex.id] >= 60 ? formatSeconds(data.targets[ex.id]) : data.targets[ex.id]}">
      </div>`).join('')}
      <div class="target-row rest-row">${check('data-restday', data.restDay, 'Slobodan dan')}<span>Slobodan dan<small>jedan propušten dan u tjednu ne prekida streak</small></span></div>
    </div>
    <button class="btn primary press" data-save style="width:100%;margin-top:12px">Spremi</button>`;
  const inputs = [...box.querySelectorAll('input')];
  const value = inp => parseTarget(exOf(inp.dataset.id), inp.value);
  const bad = inp => chosen.has(inp.dataset.id) && value(inp) == null;
  const paint = () => inputs.forEach(inp => {
    inp.classList.toggle('invalid', bad(inp));
    inp.disabled = !chosen.has(inp.dataset.id);
  });
  const flip = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); haptic(); };
  paint();
  inputs.forEach(inp => inp.addEventListener('input', paint));
  box.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.pick;
    if (!chosen.delete(id)) chosen.add(id);
    flip(b, chosen.has(id)); paint();
  }));
  let restDay = data.restDay;
  const restBtn = box.querySelector('[data-restday]');
  restBtn.addEventListener('click', () => { restDay = !restDay; flip(restBtn, restDay); });
  box.querySelector('[data-save]').addEventListener('click', () => {
    if (!chosen.size) { toast('Odaberi barem jednu vježbu'); return; }
    if (inputs.some(bad)) { toast('Provjeri crveno označene ciljeve'); return; }
    let fresh = loadDaily();
    inputs.forEach(i => { if (chosen.has(i.dataset.id)) fresh.targets[i.dataset.id] = value(i); });
    fresh = setPlan(fresh, dayKey(), CATALOG.map(e => e.id).filter(id => chosen.has(id)));
    saveDaily({ ...fresh, restDay });
    sheet.close();
    renderDaily(el);
    toast('Spremljeno');
  });
  const sheet = openSheet(box);
}
