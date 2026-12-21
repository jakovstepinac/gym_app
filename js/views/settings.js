import { db } from '../db.js';
import { buildBackup, parseBackup, exportUserExercises } from '../logic/backup.js';
import { getExercises } from './exercises.js';
import { confirmDialog, toast } from './dialog.js';
import { DAILY_KEY, loadDaily } from './daily.js';

const ACTIVE = 'activeWorkout';
const readActive = () => { try { return JSON.parse(localStorage.getItem(ACTIVE) ?? 'null'); } catch { return null; } };
const today = () => new Date().toISOString().slice(0, 10);

async function shareOrDownload(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const blobToDataUrl = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
const dataUrlToBlob = async url => (await fetch(url)).blob();

export async function render(c) {
  const [all, photos, workouts] = await Promise.all([getExercises(), db.getAll('photos'), db.getAll('workouts')]);
  const missing = all.filter(e => e.source === 'user' && !e.animation);
  c.innerHTML = `
    <section class="settings glass">
      <h3>Animacije</h3>
      <p>${missing.length ? `${missing.length} tvojih vježbi nema animaciju. Izvezi popis i pošalji ga da se nacrtaju.` : 'Sve tvoje vježbe imaju animaciju.'}</p>
      ${missing.length ? '<button class="btn ghost glass press" data-export>Izvezi vježbe</button>' : ''}
    </section>
    <section class="settings glass">
      <h3>Backup</h3>
      <p>Sve vježbe, težine, dnevni streak, treninzi (${workouts.length}) i slike (${photos.length})${readActive() ? ', uključujući trening u tijeku,' : ''} u jednoj datoteci. Spremi je negdje sigurno (Drive, računalo).</p>
      <div class="row-btns" style="margin-top:10px">
        <button class="btn primary press" data-backup>Napravi backup</button>
        <label class="btn ghost glass press file-btn">Vrati backup<input type="file" accept=".json,application/json" hidden></label>
      </div>
      <div class="error" data-msg></div>
    </section>`;

  const msg = c.querySelector('[data-msg]');
  c.querySelector('[data-export]')?.addEventListener('click', () =>
    shareOrDownload(`gym-vjezbe-${today()}.txt`, exportUserExercises(missing), 'text/plain'));

  c.querySelector('[data-backup]').addEventListener('click', async () => {
    const [exercises, weights] = await Promise.all([db.getAll('exercises'), db.getAll('weights')]);
    const ph = await Promise.all((await db.getAll('photos')).map(async p => ({ id: p.id, date: p.date, dataUrl: await blobToDataUrl(p.blob) })));
    await shareOrDownload(`gym-backup-${today()}.json`, buildBackup({ exercises, weights, workouts: await db.getAll('workouts'), photos: ph, activeWorkout: readActive(), daily: loadDaily() }), 'application/json');
  });

  c.querySelector('input[type=file]').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const r = parseBackup(await file.text());
    if (!r.ok) { msg.textContent = r.error; return; }
    if (!await confirmDialog('Ovo zamjenjuje sve trenutne podatke podacima iz backupa. Nastaviti?', { ok: 'Vrati backup', danger: true })) return;
    let photosIn;
    try {
      photosIn = await Promise.all(r.data.photos.map(async p => ({ id: p.id, date: p.date, blob: await dataUrlToBlob(p.dataUrl) })));
    } catch {
      msg.textContent = 'Slike u backupu su oštećene – ništa nije promijenjeno';
      return;
    }
    try {
      await db.replaceAll({ ...r.data, photos: photosIn });
      if (r.data.activeWorkout) localStorage.setItem(ACTIVE, JSON.stringify(r.data.activeWorkout));
      else localStorage.removeItem(ACTIVE);
      if (r.data.daily) localStorage.setItem(DAILY_KEY, JSON.stringify(r.data.daily));
    } catch {
      msg.textContent = 'Vraćanje nije uspjelo – stari podaci su ostali kakvi su bili';
      return;
    }
    await render(c);
    toast('Backup vraćen');
  });
}
