// Tjelesna težina: kartica s grafom iznad progress slika i ploča za upis.
import { normalizeBody, setBody, parseBodyKg } from '../logic/body.js';
import { dayKey } from '../logic/daily.js';
import { formatKg, stepKg } from '../logic/weights.js';
import { chartSvg } from './exercise-detail.js';
import { openSheet } from './sheet.js';
import { toast, confirmDialog } from './dialog.js';

export const BODY_KEY = 'bodyWeight';
export function loadBody() {
  try { return normalizeBody(JSON.parse(localStorage.getItem(BODY_KEY) ?? 'null')); } catch { return []; }
}
const save = list => localStorage.setItem(BODY_KEY, JSON.stringify(list));
const fmt = key => key.split('-').reverse().map(Number).join('. ') + '.';

/** compact = samo zadnja težina i gumb (ekran Trening). */
export function renderBody(el, { compact } = {}) {
  const list = loadBody(), now = list.at(-1);
  const diff = now ? Math.round((now.kg - list[0].kg) * 100) / 100 : 0;
  el.innerHTML = `
    <section class="chart-card body-card glass">
      <h3>Tjelesna težina</h3>
      <div class="weight-row"><strong>${now ? formatKg(now.kg) : '—'}</strong><button class="weight-pill glass press has" data-body>Upiši</button></div>
      <p class="muted">${!now ? 'Upiši težinu i prati je uz slike.' : list.length > 1 ? `${diff > 0 ? '+' : ''}${formatKg(diff).replace('-', '−')} od ${fmt(list[0].date)}` : `Upisano ${fmt(now.date)}`}</p>
      ${list.length > 1 && !compact ? chartSvg(list) : ''}
    </section>`;
  el.querySelector('[data-body]').addEventListener('click', () => openBody(el, compact));
}

function openBody(el, compact) {
  const box = document.createElement('div');
  const draw = () => {
    const list = loadBody();
    box.innerHTML = `
      <h3>Tjelesna težina danas</h3>
      <div class="kg-editor">
        <button class="glass press" data-d="-0.5" aria-label="Manje 0,5 kg">−0,5</button>
        <input class="kg-input glass" inputmode="decimal" autocomplete="off" aria-label="Tjelesna težina" value="${list.length ? String(list.at(-1).kg).replace('.', ',') : ''}" placeholder="80">
        <button class="glass press" data-d="0.5" aria-label="Više 0,5 kg">+0,5</button>
      </div>
      <div class="unit">kg</div>
      <div class="row-btns" style="margin-top:12px"><button class="btn primary press" data-save>Spremi</button></div>
      ${list.length ? `<ul class="history sheet-scroll short">${[...list].reverse().map(x => `<li><span>${fmt(x.date)}</span><span>${formatKg(x.kg)} <button class="x press" data-del="${x.date}" aria-label="Obriši upis ${fmt(x.date)}">×</button></span></li>`).join('')}</ul>` : ''}`;
    const input = box.querySelector('input');
    box.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
      input.value = String(stepKg(parseBodyKg(input.value) ?? 80, Number(b.dataset.d))).replace('.', ',');
      input.classList.remove('invalid');
    }));
    box.querySelector('[data-save]').addEventListener('click', () => {
      const kg = parseBodyKg(input.value);
      input.classList.toggle('invalid', kg == null);
      if (kg == null) { toast('Upiši težinu između 20 i 400 kg'); return; }
      save(setBody(loadBody(), dayKey(), kg));
      sheet.close(); renderBody(el, { compact });
    });
    box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!await confirmDialog('Obrisati ovaj upis težine?', { ok: 'Obriši', danger: true })) return;
      save(loadBody().filter(x => x.date !== b.dataset.del));
      draw(); renderBody(el, { compact });
    }));
  };
  draw();
  const sheet = openSheet(box);
}
