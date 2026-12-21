// Kartica dnevnog izazova (doma): sklekovi, plank, zgibovi -> streak.
import { DAILY, dayKey, completeDays, streak, week, parseTarget, formatTarget, formatSeconds, normalizeDaily, toggleDone } from '../logic/daily.js';
import { plural } from '../logic/workouts.js';
import { POSES } from '../anim/poses.js';
import { drawStickman, animateStickman } from '../anim/stickman.js';
import { openSheet } from './sheet.js';
import { toast } from './dialog.js';
import { haptic } from '../motion.js';

export const DAILY_KEY = 'daily';
const NS = 'http://www.w3.org/2000/svg';
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2-1.2 5-2.7 6.6C7.7 10.3 6 12.1 6 15a6 6 0 0 0 12 0c0-2.6-1.3-4.6-2.6-6 .1 1.6-.5 3-1.7 3.6.4-3.4-.6-7.6-1.7-10.6z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function loadDaily() {
  try { return normalizeDaily(JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null')); } catch { return normalizeDaily(null); }
}
const saveDaily = d => localStorage.setItem(DAILY_KEY, JSON.stringify(d));
// izrez crteža: tijelo na podu je široko i nisko, zgib uzak i visok
const CROP = { sklekovi: '0 56 100 42', plank: '0 62 100 36', zgibovi: '12 0 76 98' };
const dana = n => `${n} ${plural(n, 'dan', 'dana', 'dana')}`;

function icon(id, frame = 0) {
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('daily-icon');
  drawStickman(svg, POSES[DAILY.find(d => d.id === id).anim], frame);
  svg.setAttribute('viewBox', CROP[id]);
  return svg;
}

/** Nacrtaj karticu u el (zamjenjuje sadržaj). */
export function renderDaily(el, { just } = {}) {
  const data = loadDaily();
  const today = dayKey();
  const doneToday = data.log[today] ?? [];
  const days = completeDays(data.log);
  const s = streak(days, today);
  const left = DAILY.length - doneToday.length;
  const msg = s.todayDone ? 'Dan odrađen! Vidimo se sutra.'
    : s.current ? `Odradi danas da streak ne pukne · još ${left}`
    : 'Odradi sve tri vježbe i kreni sa streakom.';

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
        <span class="${d.done ? 'done' : ''} ${d.isToday ? 'today' : ''} ${d.future ? 'future' : ''}"><i></i>${d.label}</span>`).join('')}
      </div>
      <div class="daily-list"></div>
      <p class="daily-msg">${msg}</p>
    </section>`;

  const list = el.querySelector('.daily-list');
  for (const ex of DAILY) {
    const done = doneToday.includes(ex.id);
    const row = document.createElement('button');
    row.className = `daily-row press ${done ? 'done' : ''} ${just === ex.id ? 'just' : ''}`;
    row.setAttribute('aria-pressed', String(done));
    row.innerHTML = `
      <span class="daily-name">${ex.name}<small>${formatTarget(ex, data.targets[ex.id])}</small></span>
      <span class="daily-check">${ex.unit === 's' && !done ? '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>' : CHECK}</span>`;
    row.prepend(icon(ex.id, ex.id === 'zgibovi' ? 1 : 0));
    row.addEventListener('click', () => {
      if (ex.unit === 's' && !done) openTimer(ex, data.targets[ex.id], () => mark(el, ex.id));
      else mark(el, ex.id);
    });
    list.append(row);
  }
  el.querySelector('[data-edit]').addEventListener('click', () => openTargets(el));
}

/** Označi / odznači vježbu za danas. */
function mark(el, id) {
  const data = loadDaily();
  const today = dayKey();
  const before = streak(completeDays(data.log), today);
  data.log = toggleDone(data.log, today, id);
  saveDaily(data);
  const after = streak(completeDays(data.log), today);
  renderDaily(el, { just: id });
  if (!before.todayDone && after.todayDone) {
    haptic([15, 60, 25]);
    el.querySelector('.daily')?.classList.add('celebrate');
    toast(`Dan odrađen 🔥 ${dana(after.current)} zaredom`);
  } else haptic(10);
}

/** Štoperica za plank: odbrojava cilj, na kraju vibrira i označi plank. */
function openTimer(ex, seconds, onDone) {
  const box = document.createElement('div');
  box.className = 'timer-sheet';
  box.innerHTML = `
    <h3>${ex.name}</h3>
    <svg class="timer-anim"></svg>
    <div class="timer-time" data-time>${formatSeconds(seconds)}</div>
    <div class="timer-bar"><i data-bar></i></div>
    <div class="row-btns">
      <button class="btn ghost glass press" data-skip>Već odrađeno</button>
      <button class="btn primary press" data-go>Kreni</button>
    </div>`;
  const animEl = box.querySelector('.timer-anim');
  const stopAnim = animateStickman(animEl, POSES[ex.anim], 3000);
  animEl.setAttribute('viewBox', CROP[ex.id]);
  const timeEl = box.querySelector('[data-time]'), bar = box.querySelector('[data-bar]'), go = box.querySelector('[data-go]');
  let left = seconds * 1000, startedAt = null, tick = null, lock = null, finished = false;

  const paint = () => {
    const ms = startedAt ? Math.max(0, left - (Date.now() - startedAt)) : left;
    timeEl.textContent = formatSeconds(Math.ceil(ms / 1000));
    bar.style.transform = `scaleX(${1 - ms / (seconds * 1000)})`;
    if (startedAt && ms <= 0) finish();
  };
  const stop = () => { clearInterval(tick); tick = null; lock?.release?.().catch(() => {}); lock = null; };
  const finish = () => {
    if (finished) return;
    finished = true;
    stop();
    navigator.vibrate?.([200, 100, 200]);
    timeEl.textContent = 'Gotovo!';
    box.classList.add('finished');
    onDone();
    setTimeout(() => sheet.close(), 900);
  };
  go.addEventListener('click', async () => {
    if (startedAt) { // pauza
      left -= Date.now() - startedAt; startedAt = null; stop();
      go.textContent = 'Nastavi'; box.classList.remove('running');
      return;
    }
    startedAt = Date.now();
    go.textContent = 'Pauza'; box.classList.add('running');
    haptic(12);
    tick = setInterval(paint, 200);
    try { lock = await navigator.wakeLock?.request('screen'); } catch {} // ekran ne gasi dok traje
  });
  box.querySelector('[data-skip]').addEventListener('click', () => { if (!finished) { finished = true; stop(); onDone(); sheet.close(); } });
  const sheet = openSheet(box, { onClose: () => { stop(); stopAnim(); } });
}

/** Ploča za promjenu dnevnih ciljeva. */
function openTargets(el) {
  const data = loadDaily();
  const box = document.createElement('div');
  box.innerHTML = `
    <h3>Dnevni ciljevi</h3>
    <p class="sheet-note">Dan se računa kad odradiš sve tri vježbe.</p>
    ${DAILY.map(ex => `
      <label class="target-row">
        <span>${ex.name}<small>${ex.unit === 's' ? 'sekunde ili 1:30' : 'ponavljanja'}</small></span>
        <input class="field glass" data-id="${ex.id}" inputmode="${ex.unit === 's' ? 'text' : 'numeric'}" value="${ex.unit === 's' && data.targets[ex.id] >= 60 ? formatSeconds(data.targets[ex.id]) : data.targets[ex.id]}">
      </label>`).join('')}
    <button class="btn primary press" data-save style="width:100%;margin-top:8px">Spremi</button>`;
  const inputs = [...box.querySelectorAll('input')];
  const value = inp => parseTarget(DAILY.find(d => d.id === inp.dataset.id), inp.value);
  inputs.forEach(inp => inp.addEventListener('input', () => inp.classList.toggle('invalid', value(inp) == null)));
  box.querySelector('[data-save]').addEventListener('click', () => {
    const bad = inputs.filter(i => value(i) == null);
    inputs.forEach(i => i.classList.toggle('invalid', bad.includes(i)));
    if (bad.length) { toast('Provjeri crveno označene ciljeve'); return; }
    const fresh = loadDaily();
    inputs.forEach(i => { fresh.targets[i.dataset.id] = value(i); });
    saveDaily(fresh);
    sheet.close();
    renderDaily(el);
    toast('Ciljevi spremljeni');
  });
  const sheet = openSheet(box);
}
