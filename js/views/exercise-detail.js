import { db } from '../db.js';
import { POSES } from '../anim/poses.js';
import { animateStickman, drawStickman } from '../anim/stickman.js';
import { formatKg } from '../logic/weights.js';
import { thinPoints } from '../logic/stats.js';
import { exerciseHistory, bestFromWorkouts } from '../logic/records.js';
import { formatSets, plural } from '../logic/workouts.js';
import { openWeightSheet, getWeights, loadWorking, paintPair, escapeHtml } from './weight-sheet.js';
import { openExerciseForm } from './exercise-form.js';
import { openScreen, screenHead, screenCount } from './screen.js';
import { confirmDialog, toast } from './dialog.js';
import { openSheet } from './sheet.js';
import { metaButton, metaForm, saveMeta } from './meta.js';

const LABELS = { push: 'PUSH', pull: 'PULL', legs: 'LEGS', home: 'DOMA' };

export async function deleteUserExercise(id) {
  await db.deleteByIndex('weights', 'exerciseId', id);
  await db.delete('exercises', id);
  saveMeta(id, null);
}

const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Ekran vježbe koji izlazi zdesna. onClose se zove kad se zatvori (osvježi mrežu). */
let opening = false;
export async function openExerciseDetail(ex, { onClose, stacked } = {}) {
  if (opening || screenCount() > (stacked ? 1 : 0)) return; // brzi dvostruki dodir = jedan ekran
  opening = true;
  let weights, workouts, pair;
  try {
    [weights, workouts] = await Promise.all([getWeights(ex.id), db.getAll('workouts')]);
    pair = await loadWorking(ex.id, workouts);
  } finally { opening = false; }
  const anim = POSES[ex.animation];
  const s = openScreen();
  const c = s.el;
  const tag = `${LABELS[ex.category]}${ex.group ? ` · ${escapeHtml(ex.group).toUpperCase()}` : ''}`;

  c.innerHTML = `
    ${screenHead(escapeHtml(ex.name), tag)}
    <article class="detail glass">
      <div class="stage">${anim ? '<svg></svg>' : '<div class="no-anim">bez animacije</div>'}</div>
      <div class="section" ${ex.category === 'home' && ex.group !== 'Bučice' ? 'hidden' : ''}>
        <h3>Moje težine</h3>
        <div class="weight-row">
          <button class="weight-pill glass press"></button>
          <span style="color:var(--muted);font-size:13px">dodirni za promjenu</span>
        </div>
        <div data-meta-slot></div>
        <div class="record" hidden></div>
        <div class="chart-wrap"></div>
        <ul class="history"></ul>
        <button class="link press" data-all hidden>Prikaži sve</button>
      </div>
      ${ex.instructions ? `<div class="section"><h3>Kako se radi</h3><p>${escapeHtml(ex.instructions)}</p></div>` : ''}
      ${ex.mistakes?.length ? `<div class="section"><h3>Česte greške</h3><ul>${ex.mistakes.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></div>` : ''}
      ${ex.source === 'user' ? `<div class="row-btns"><button class="btn ghost glass press" data-edit>Uredi</button><button class="btn danger glass press" data-del>Obriši</button></div>` : ''}
    </article>`;

  // animacija kreće kad ekran doklizne (glatko klizanje)
  let stopAnim = () => {};
  const startT = setTimeout(() => { if (anim) stopAnim = animateStickman(c.querySelector('.stage svg'), anim); }, 380);
  if (anim) drawStickman(c.querySelector('.stage svg'), anim, 0); // odmah nacrtaj prvi položaj
  s.onClose(() => { clearTimeout(startT); stopAnim(); onClose?.(); });
  const history = async () => renderHistory(c, exerciseHistory(ex.id, await getWeights(ex.id), workouts), removeWeight);
  async function removeWeight(id) {
    if (!await confirmDialog('Obrisati ovu upisanu težinu?', { ok: 'Obriši', danger: true })) return;
    await db.delete('weights', id);
    paintPair(pill, await loadWorking(ex.id, workouts));
    await history();
    toast('Težina obrisana');
  }
  renderHistory(c, exerciseHistory(ex.id, weights, workouts), removeWeight);
  c.querySelector('[data-all]').addEventListener('click', () => { c.querySelector('.history').classList.add('all'); history(); });

  const slot = c.querySelector('[data-meta-slot]');
  const paintMeta = () => {
    slot.innerHTML = metaButton(ex.id);
    slot.firstElementChild.addEventListener('click', () => {
      const box = document.createElement('div');
      metaForm(box, ex, () => { sheet.close(); paintMeta(); });
      const sheet = openSheet(box);
    });
  };
  paintMeta();
  const best = bestFromWorkouts(workouts, ex.id);
  if (best) {
    const el = c.querySelector('.record');
    el.hidden = false;
    el.textContent = `🏆 Rekord: ${best.kg ? `${formatKg(best.kg)} × ${best.reps}` : best.unit === 's' ? `${best.reps} s` : `${best.reps} ${plural(best.reps, 'ponavljanje', 'ponavljanja', 'ponavljanja')}`}`;
  }

  c.querySelector('[data-back]').addEventListener('click', s.close);

  const pill = c.querySelector('.weight-pill');
  paintPair(pill, pair);
  pill.addEventListener('click', async () => {
    if (!await openWeightSheet(ex)) return;
    paintPair(pill, await loadWorking(ex.id, workouts));
    await history();
  });

  c.querySelector('[data-edit]')?.addEventListener('click', async () => {
    if (await openExerciseForm(ex)) s.close();
  });
  c.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!await confirmDialog('Obrisati vježbu i njenu povijest težina?', { ok: 'Obriši', danger: true })) return;
    await deleteUserExercise(ex.id);
    s.close();
  });
}

const SHORT = 8;
function renderHistory(c, history, onRemove) {
  const weights = history.filter(p => p.kg != null);
  const wrap = c.querySelector('.chart-wrap');
  wrap.innerHTML = weights.length >= 2 ? chartSvg(weights) : '';
  const ul = c.querySelector('.history');
  const all = ul.classList.contains('all');
  c.querySelector('[data-all]').hidden = all || history.length <= SHORT;
  ul.innerHTML = [...history].reverse().slice(0, all ? undefined : SHORT)
    .map(w => `<li><span>${fmtDate(w.date)}</span><span>${w.sets ? formatSets(w.sets) : formatKg(w.kg)}${canRemove(w) ? ` <button class="x press" data-rmw="${escapeHtml(w.weightId)}" aria-label="Obriši ovu težinu">×</button>` : ''}</span></li>`).join('');
  ul.querySelectorAll('[data-rmw]').forEach(b => b.addEventListener('click', () => onRemove(b.dataset.rmw)));
}

// početna težina iz popisa vježbi bi se pri idućem otvaranju ionako vratila
const canRemove = w => w.weightId && !String(w.weightId).startsWith('seed-');

export function chartSvg(all) {
  const weights = thinPoints(all, 60);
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
