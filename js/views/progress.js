import { db } from '../db.js';
import { needsPhotoReminder, fitWithin } from '../logic/progress.js';
import { confirmDialog, toast } from './dialog.js';
import { backStack } from '../back.js';
import { slideSwap, reducedMotion } from '../motion.js';
import { monthCount, weekStreak, weeklyCounts, splitCounts, setsInMonth, weightGains, monthSummary } from '../logic/stats.js';
import { trainedWeights } from '../logic/records.js';
import { completeDays, gymDays, idsOn } from '../logic/daily.js';
import { formatMinutes, plural } from '../logic/workouts.js';
import { loadDaily } from './daily.js';
import { renderBody } from './body.js';
import { getExercises } from './exercises.js';
import { escapeHtml } from './weight-sheet.js';

let urls = [];
let container;
let compare = null; // null = isključeno, [] = biram slike

const fmtDate = iso => new Date(iso).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });
const urlFor = photo => { const u = URL.createObjectURL(photo.blob); urls.push(u); return u; };

export function cleanup() { urls.forEach(URL.revokeObjectURL); urls = []; }

export async function resizeImage(file) {
  const bmp = await createImageBitmap(file);
  const { width, height } = fitWithin(bmp.width, bmp.height);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d').drawImage(bmp, 0, 0, width, height);
  bmp.close?.();
  return new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.85));
}

const MODE_KEY = 'progressMode';
let mode = localStorage.getItem(MODE_KEY) === 'photos' ? 'photos' : 'stats';

export async function render(c) {
  container = c;
  cleanup();
  const seg = `<div class="segmented two glass no-swipe">
      <span class="seg-thumb" style="transform:translateX(${mode === 'stats' ? 0 : 100}%)"></span>
      <button class="press ${mode === 'stats' ? 'active' : ''}" data-mode="stats">STATISTIKA</button>
      <button class="press ${mode === 'photos' ? 'active' : ''}" data-mode="photos">SLIKE</button>
    </div><div class="progress-body"></div>`;
  c.innerHTML = seg;
  c.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', async () => {
    if (b.dataset.mode === mode) return;
    const dir = b.dataset.mode === 'photos' ? 1 : -1;
    mode = b.dataset.mode;
    localStorage.setItem(MODE_KEY, mode);
    c.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x === b));
    c.querySelector('.seg-thumb').style.transform = `translateX(${mode === 'stats' ? 0 : 100}%)`;
    const body = c.querySelector('.progress-body');
    await slideSwap(body, dir, () => (mode === 'stats' ? renderStats(body) : renderPhotos(body)));
  }));
  const body = c.querySelector('.progress-body');
  await (mode === 'stats' ? renderStats(body) : renderPhotos(body));
}

const DAY_LABEL = { push: 'PUSH', pull: 'PULL', legs: 'LEGS' };
const fmtKg = kg => `${String(kg).replace('.', ',')} kg`;

async function renderStats(c) {
  const [workouts, weights, exercises] = await Promise.all([db.getAll('workouts'), db.getAll('weights'), getExercises()]);
  const now = new Date();
  const weeks = weeklyCounts(workouts, now, 8);
  const split = splitCounts(workouts);
  const splitTotal = split.push + split.pull + split.legs;
  const gains = weightGains(exercises, trainedWeights(weights, workouts)).slice(0, 6);
  const maxWeek = Math.max(3, ...weeks.map(w => w.count));
  const streak = weekStreak(workouts, now), month = monthCount(workouts, now), sets = setsInMonth(workouts, now);

  const tiles = [
    [month, `${plural(month, 'trening', 'treninga', 'treninga')} ovaj mjesec`],
    [streak, `${plural(streak, 'tjedan', 'tjedna', 'tjedana')} zaredom`],
    [sets, `${plural(sets, 'serija', 'serije', 'serija')} ovaj mjesec`],
    [workouts.length, `${plural(workouts.length, 'trening', 'treninga', 'treninga')} ukupno`],
  ];
  const barW = 100 / weeks.length;
  c.innerHTML = `
    <div class="stat-grid">${tiles.map(([n, label], i) => `
      <div class="stat glass" style="--i:${i}"><strong data-count="${n}">0</strong><span>${label}</span></div>`).join('')}
    </div>

    <section class="chart-card glass month-card" style="--i:4" data-month></section>

    <section class="chart-card glass" style="--i:4">
      <h3>Treninzi po tjednima</h3>
      <svg class="bars" viewBox="0 0 100 46" preserveAspectRatio="none">
        ${weeks.map((w, i) => {
          const h = (w.count / maxWeek) * 40;
          return `<rect class="${i === weeks.length - 1 ? 'now' : ''}" x="${i * barW + barW * 0.18}" y="${42 - h}" width="${barW * 0.64}" height="${Math.max(h, 0.8)}" rx="1.6" style="--d:${i * 40}ms"/>`;
        }).join('')}
      </svg>
      <div class="bar-labels">${weeks.map(w => `<span>${w.count || ''}<small>${w.start.getDate()}.${w.start.getMonth() + 1}.</small></span>`).join('')}</div>
    </section>

    <section class="chart-card glass" style="--i:5">
      <h3>Push · Pull · Legs</h3>
      ${splitTotal ? `
        <div class="split-bar">${['push', 'pull', 'legs'].map(k => split[k] ? `<span class="s-${k}" style="flex:${split[k]}"></span>` : '').join('')}</div>
        <div class="split-legend">${['push', 'pull', 'legs'].map(k => `<span><i class="s-${k}"></i>${DAY_LABEL[k]} <b>${split[k]}</b></span>`).join('')}</div>`
      : '<p class="muted">Završi prvi trening da vidiš omjer.</p>'}
    </section>

    <section class="chart-card glass" style="--i:6">
      <h3>Najveći napredak težine</h3>
      ${gains.length ? `<ul class="gains">${gains.map(g => `
        <li><span class="g-name">${escapeHtml(g.name)}</span>
          <span class="g-kg">${fmtKg(g.from)} → ${fmtKg(g.to)}</span>
          <span class="g-pct ${g.diff < 0 ? 'down' : ''}">${g.pct == null ? 'novo' : `${g.diff > 0 ? '+' : ''}${String(g.pct).replace('.', ',')}%`}</span></li>`).join('')}</ul>`
      : '<p class="muted">Kad na treningu digneš više nego prije, ovdje vidiš svoj napredak.</p>'}
    </section>`;

  renderMonth(c.querySelector('[data-month]'), workouts, now);

  // brojanje samo pri prvom prikazu; osvježavanje pokaže broj odmah
  const settled = !!c.closest('.settled');
  c.querySelectorAll('[data-count]').forEach(el => (settled ? (el.textContent = el.dataset.count) : countUp(el, Number(el.dataset.count))));
}

/** Mjesečni pregled s usporedbom; tekući mjesec se uspoređuje s istim brojem dana prošlog. */
function renderMonth(el, workouts, now, back = 0) {
  const daily = loadDaily();
  const days = new Set([...completeDays(daily.log, k => idsOn(daily, k)), ...gymDays(workouts)]); // isto kao streak
  const at = n => new Date(now.getFullYear(), now.getMonth() - n, 1);
  const sum = (d, toDay) => monthSummary(workouts, days, d.getFullYear(), d.getMonth(), toDay);
  const d = at(back), cur = sum(d), prev = sum(at(back + 1), back ? 31 : now.getDate());
  const first = [...workouts.map(w => new Date(w.date)), ...[...days].map(k => new Date(`${k}T12:00`))].reduce((a, b) => (a < b ? a : b), now);
  const row = (label, key) => {
    const diff = cur[key] - prev[key];
    return `<li><span>${label}</span><b>${cur[key]}</b><small class="${diff > 0 ? 'up' : ''}">${diff ? `${diff > 0 ? '+' : '−'}${Math.abs(diff)}` : '='}</small></li>`;
  };
  el.innerHTML = `
    <div class="month-head">
      <button class="press" data-prev aria-label="Prethodni mjesec" ${at(back) <= first ? 'disabled' : ''}>‹</button>
      <h3>${d.toLocaleDateString('hr-HR', { month: 'long', year: 'numeric' })}</h3>
      <button class="press" data-next aria-label="Sljedeći mjesec" ${back ? '' : 'disabled'}>›</button>
    </div>
    <ul class="month-list">
      ${row('Treninzi', 'workouts')}${row('Serije', 'sets')}${row('Novi rekordi', 'records')}${row('Aktivni dani', 'dailyDays')}
      <li><span>Prosječan trening</span><b>${cur.avgSeconds ? formatMinutes(cur.avgSeconds) : '—'}</b><small></small></li>
    </ul>
    <p class="muted">Usporedba: ${back ? 'mjesec prije' : `prošli mjesec do ${now.getDate()}. dana`}.</p>`;
  el.querySelector('[data-prev]').addEventListener('click', () => renderMonth(el, workouts, now, back + 1));
  el.querySelector('[data-next]').addEventListener('click', () => renderMonth(el, workouts, now, back - 1));
}

function countUp(el, to) {
  if (!to) { el.textContent = '0'; return; }
  const t0 = performance.now(), dur = 700;
  const step = t => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function renderPhotos(c) {
  const photos = (await db.getAll('photos')).sort((a, b) => b.date.localeCompare(a.date));
  c.innerHTML = `
    <div data-body-card></div>
    ${needsPhotoReminder(photos) ? `<div class="reminder glass"><span class="dot"></span>${photos.length ? 'Prošlo je više od mjesec dana – vrijeme je za novu progress sliku.' : 'Dodaj prvu progress sliku da možeš pratiti napredak.'}</div>` : ''}
    <div class="row-btns" style="margin-top:0">
      <label class="btn primary press file-btn">Dodaj sliku<input type="file" accept="image/*" hidden></label>
      ${photos.length >= 2 ? `<button class="btn ghost glass press ${compare ? 'on' : ''}" data-compare>${compare ? 'Odustani' : 'Usporedi'}</button>` : ''}
    </div>
    ${compare ? '<p class="hint">Odaberi dvije slike za usporedbu.</p>' : ''}
    ${photos.length ? '' : '<div class="empty-state glass"><strong>Nema slika</strong>Slike ostaju samo na ovom mobitelu.</div>'}
    <div class="photo-grid">${photos.map((p, i) => `
      <button class="photo glass press ${compare?.includes(p.id) ? 'picked' : ''}" data-id="${p.id}" style="--i:${i}">
        <img src="${urlFor(p)}" alt="">
        <span>${fmtDate(p.date)}</span>
      </button>`).join('')}</div>`;

  if (!compare) renderBody(c.querySelector('[data-body-card]'));
  c.querySelector('input[type=file]').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    let blob;
    try { blob = await resizeImage(file); if (!blob) throw new Error(); } catch { toast('Ova slika se ne može učitati'); return; }
    await db.put('photos', { id: crypto.randomUUID(), date: new Date().toISOString(), blob });
    render(container); // tab je u međuvremenu mogao prijeći na statistiku
  });
  c.querySelector('[data-compare]')?.addEventListener('click', () => { compare = compare ? null : []; renderPhotos(c); });
  c.querySelectorAll('.photo').forEach((b, i) => b.addEventListener('click', () => {
    const p = photos[i];
    if (compare) {
      compare = compare.includes(p.id) ? compare.filter(x => x !== p.id) : [...compare, p.id];
      if (compare.length === 2) { const pair = compare.map(id => photos.find(x => x.id === id)); compare = null; showCompare(pair); }
      else b.classList.toggle('picked');
      return;
    }
    showPhoto(p, b.querySelector('img'));
  }));
}

function overlay(html) {
  const o = document.createElement('div');
  o.className = 'viewer';
  o.innerHTML = html;
  document.body.append(o);
  return o;
}

/** Slika "izraste" iz sličice (FLIP), zatvaranje je obrnuto. */
function zoomFrom(img, thumb, reverse = false) {
  if (reducedMotion() || !thumb?.isConnected) return;
  const a = thumb.getBoundingClientRect(), b = img.getBoundingClientRect();
  if (!b.width || !a.width) return;
  const from = `translate(${a.left - b.left + (a.width - b.width) / 2}px, ${a.top - b.top + (a.height - b.height) / 2}px) scale(${a.width / b.width})`;
  const frames = [{ transform: from }, { transform: 'none' }];
  img.animate(reverse ? frames.reverse() : frames, { duration: reverse ? 260 : 380, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' });
}

function closeOverlay(o) {
  o.classList.add('closing');
  setTimeout(() => o.remove(), 260);
}

function showPhoto(p, thumb) {
  const o = overlay(`
    <img src="${thumb.src}" alt="">
    <div class="viewer-bar glass"><span>${fmtDate(p.date)}</span><button class="btn danger press small" data-del>Obriši</button><button class="btn ghost press small" data-close>Zatvori</button></div>`);
  const big = o.querySelector('img');
  zoomFrom(big, thumb);
  let release = backStack.push(() => { release = null; close(); });
  const close = () => {
    release?.(); release = null;
    if (o.classList.contains('closing')) return;
    zoomFrom(big, thumb, true);
    closeOverlay(o);
  };
  o.querySelector('[data-close]').addEventListener('click', close);
  big.addEventListener('click', close);
  o.querySelector('[data-del]').addEventListener('click', async () => {
    if (!await confirmDialog('Obrisati ovu sliku?', { ok: 'Obriši', danger: true })) return;
    await db.delete('photos', p.id);
    release?.(); release = null;
    closeOverlay(o);
    render(container);
  });
}

function showCompare(pair) {
  const [older, newer] = [...pair].sort((x, y) => x.date.localeCompare(y.date));
  const o = overlay(`
    <div class="compare">
      <figure><img src="${urlFor(older)}" alt=""><figcaption>${fmtDate(older.date)}</figcaption></figure>
      <figure><img src="${urlFor(newer)}" alt=""><figcaption>${fmtDate(newer.date)}</figcaption></figure>
    </div>
    <div class="viewer-bar glass"><span>Usporedba</span><button class="btn ghost press small" data-close>Zatvori</button></div>`);
  let release = backStack.push(() => { release = null; close(); });
  const close = () => {
    release?.(); release = null;
    if (o.classList.contains('closing')) return;
    closeOverlay(o);
    render(container);
  };
  o.querySelector('[data-close]').addEventListener('click', close);
}

