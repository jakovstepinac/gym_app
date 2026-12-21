import { db } from '../db.js';
import { needsPhotoReminder, fitWithin } from '../logic/progress.js';
import { transition } from '../app.js';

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

export async function render(c) {
  container = c;
  cleanup();
  const photos = (await db.getAll('photos')).sort((a, b) => b.date.localeCompare(a.date));
  c.innerHTML = `
    ${needsPhotoReminder(photos) ? `<div class="reminder glass"><span class="dot"></span>${photos.length ? 'Prošlo je više od mjesec dana – vrijeme je za novu progress sliku.' : 'Dodaj prvu progress sliku da možeš pratiti napredak.'}</div>` : ''}
    <div class="row-btns" style="margin-top:0">
      <label class="btn primary press file-btn">Dodaj sliku<input type="file" accept="image/*" hidden></label>
      ${photos.length >= 2 ? `<button class="btn ghost glass press ${compare ? 'on' : ''}" data-compare>${compare ? 'Odustani' : 'Usporedi'}</button>` : ''}
    </div>
    ${compare ? '<p class="hint">Odaberi dvije slike za usporedbu.</p>' : ''}
    ${photos.length ? '' : '<div class="empty-state glass"><strong>Nema slika</strong>Slike ostaju samo na ovom mobitelu.</div>'}
    <div class="photo-grid">${photos.map((p, i) => `
      <button class="photo glass press ${compare?.includes(p.id) ? 'picked' : ''}" data-id="${p.id}" style="--i:${i}">
        <img src="${urlFor(p)}" alt="" style="view-transition-name:ph-${i}">
        <span>${fmtDate(p.date)}</span>
      </button>`).join('')}</div>`;

  c.querySelector('input[type=file]').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const blob = await resizeImage(file);
    await db.put('photos', { id: crypto.randomUUID(), date: new Date().toISOString(), blob });
    render(c);
  });
  c.querySelector('[data-compare]')?.addEventListener('click', () => { compare = compare ? null : []; render(c); });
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
  return o;
}

async function showPhoto(p, img) {
  const name = img.style.viewTransitionName;
  const o = overlay(`
    <img src="${img.src}" alt="" style="view-transition-name:${name}">
    <div class="viewer-bar glass"><span>${fmtDate(p.date)}</span><button class="btn danger press small" data-del>Obriši</button><button class="btn ghost press small" data-close>Zatvori</button></div>`);
  img.style.viewTransitionName = 'none';
  await transition(() => document.body.append(o));
  const close = async () => {
    o.querySelector('img').style.viewTransitionName = name;
    img.style.viewTransitionName = 'none';
    await transition(() => { o.remove(); img.style.viewTransitionName = name; });
  };
  o.querySelector('[data-close]').addEventListener('click', close);
  o.querySelector('img').addEventListener('click', close);
  o.querySelector('[data-del]').addEventListener('click', async () => {
    if (!confirm('Obrisati ovu sliku?')) return;
    await db.delete('photos', p.id);
    o.remove();
    render(container);
  });
}

async function showCompare([a, b]) {
  const [older, newer] = [a, b].sort((x, y) => x.date.localeCompare(y.date));
  const o = overlay(`
    <div class="compare">
      <figure><img src="${urlFor(older)}" alt=""><figcaption>${fmtDate(older.date)}</figcaption></figure>
      <figure><img src="${urlFor(newer)}" alt=""><figcaption>${fmtDate(newer.date)}</figcaption></figure>
    </div>
    <div class="viewer-bar glass"><span>Usporedba</span><button class="btn ghost press small" data-close>Zatvori</button></div>`);
  await transition(() => document.body.append(o));
  o.querySelector('[data-close]').addEventListener('click', () => transition(() => { o.remove(); render(container); }));
}
