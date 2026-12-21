import { db } from '../db.js';
import { POSES } from '../anim/poses.js';
import { animateStickman } from '../anim/stickman.js';
import { currentKg, formatKg } from '../logic/weights.js';
import { setTitle } from '../app.js';
import { openWeightSheet, getWeights, countTo, escapeHtml } from './weight-sheet.js';
import { openExerciseForm } from './exercise-form.js';
import { backStack } from '../back.js';

let stopAnim = () => {};
const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };

export async function deleteUserExercise(id) {
  await db.deleteByIndex('weights', 'exerciseId', id);
  await db.delete('exercises', id);
}

const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export async function openExerciseDetail(ex, c, { onBack, onChanged }) {
  dropDetail();
  setTitle('');
  const weights = (await getWeights(ex.id)).sort((a, b) => a.date.localeCompare(b.date));
  const kg = currentKg(weights);
  const anim = POSES[ex.animation];

  c.innerHTML = `
    <article class="detail glass" style="view-transition-name:hero">
      <div class="detail-head">
        <button class="back-btn glass press" aria-label="Natrag"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div><span class="tag">${LABELS[ex.category]}${ex.group ? ` · ${escapeHtml(ex.group).toUpperCase()}` : ''}</span><h2 style="view-transition-name:hero-name">${escapeHtml(ex.name)}</h2></div>
      </div>
      <div class="stage" style="view-transition-name:hero-icon">
        ${anim ? '<svg></svg>' : '<div class="no-anim">bez animacije</div>'}
      </div>
      <div class="section">
        <h3>Moja težina</h3>
        <div class="weight-row">
          <button class="weight-pill glass press ${kg == null ? 'empty' : 'has'}">${formatKg(kg)}</button>
          <span style="color:var(--muted);font-size:13px">dodirni za promjenu</span>
        </div>
        <div class="chart-wrap"></div>
        <ul class="history"></ul>
      </div>
      ${ex.instructions ? `<div class="section"><h3>Kako se radi</h3><p>${escapeHtml(ex.instructions)}</p></div>` : ''}
      ${ex.mistakes?.length ? `<div class="section"><h3>Česte greške</h3><ul>${ex.mistakes.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></div>` : ''}
      ${ex.source === 'user' ? `<div class="row-btns"><button class="btn ghost glass press" data-edit>Uredi</button><button class="btn danger glass press" data-del>Obriši</button></div>` : ''}
    </article>`;

  if (anim) stopAnim = animateStickman(c.querySelector('.stage svg'), anim);
  renderHistory(c, weights);

  // Android back zatvara ekran vježbe (vraća na mrežu), umjesto da izađe iz aplikacije.
  const release = backStack.push(() => { releaseDetail = null; stopAnim(); onBack(); });
  releaseDetail = release;
  const leave = fn => { dropDetail(); stopAnim(); fn(); };

  c.querySelector('.back-btn').addEventListener('click', () => leave(onBack));

  const pill = c.querySelector('.weight-pill');
  pill.addEventListener('click', async () => {
    const before = currentKg(await getWeights(ex.id));
    const next = await openWeightSheet(ex);
    if (next === undefined) return;
    pill.classList.toggle('has', next != null);
    pill.classList.toggle('empty', next == null);
    countTo(pill, before, next, formatKg);
    renderHistory(c, (await getWeights(ex.id)).sort((a, b) => a.date.localeCompare(b.date)));
  });

  c.querySelector('[data-edit]')?.addEventListener('click', async () => {
    if (await openExerciseForm(ex)) leave(onChanged);
  });
  c.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!confirm('Obrisati vježbu i njenu povijest težina?')) return;
    await deleteUserExercise(ex.id);
    leave(onChanged);
  });
}

let releaseDetail = null;
/** Zatvori zapis ekrana vježbe u povijesti (npr. kad korisnik ode na drugi tab). */
export function dropDetail() {
  releaseDetail?.();
  releaseDetail = null;
  stopAnim();
}
export const isDetailOpen = () => releaseDetail !== null;

function renderHistory(c, weights) {
  const wrap = c.querySelector('.chart-wrap');
  wrap.innerHTML = weights.length >= 2 ? chartSvg(weights) : '';
  c.querySelector('.history').innerHTML = [...weights].reverse().slice(0, 8)
    .map(w => `<li><span>${fmtDate(w.date)}</span><span>${formatKg(w.kg)}</span></li>`).join('');
}

function chartSvg(weights) {
  const W = 300, H = 110, P = 10;
  const ys = weights.map(w => w.kg);
  const min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1;
  const pts = weights.map((w, i) => [P + (i / (weights.length - 1)) * (W - 2 * P), H - P - ((w.kg - min) / span) * (H - 2 * P)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff2d3d" stop-opacity=".35"/><stop offset="1" stop-color="#ff2d3d" stop-opacity="0"/></linearGradient></defs>
    <path class="area" d="${d} L${pts.at(-1)[0]},${H} L${pts[0][0]},${H} Z"/>
    <path class="line" d="${d}"/>
    ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5"/>`).join('')}
  </svg>`;
}
