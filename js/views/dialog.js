import { backStack } from '../back.js';
import { haptic } from '../motion.js';
import { escapeHtml } from './weight-sheet.js';

/** Prozor za potvrdu u stilu aplikacije. Vraća Promise<boolean>. Back gumb = odustani. */
export function confirmDialog(message, { ok = 'U redu', cancel = 'Odustani', danger = false } = {}) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `
      <div class="dialog glass" role="alertdialog">
        <p>${escapeHtml(message)}</p>
        <div class="row-btns">
          <button class="btn ghost glass press" data-no>${escapeHtml(cancel)}</button>
          <button class="btn ${danger ? 'danger-fill' : 'primary'} press" data-yes>${escapeHtml(ok)}</button>
        </div>
      </div>`;
    document.body.append(wrap);
    haptic(danger ? 15 : 8);
    let done = false;
    const release = backStack.push(() => finish(false, true));
    function finish(value, fromBack = false) {
      if (done) return;
      done = true;
      if (!fromBack) release();
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 200);
      resolve(value);
    }
    wrap.querySelector('[data-yes]').addEventListener('click', () => finish(true));
    wrap.querySelector('[data-no]').addEventListener('click', () => finish(false));
    wrap.addEventListener('click', e => { if (e.target === wrap) finish(false); });
  });
}

/** Kratka obavijest pri dnu ekrana. */
export function toast(message) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast glass';
  t.textContent = message;
  document.body.append(t);
  setTimeout(() => { t.classList.add('closing'); setTimeout(() => t.remove(), 300); }, 2200);
}
