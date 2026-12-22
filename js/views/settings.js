import { db } from '../db.js';
import { buildBackup, parseBackup, exportUserExercises } from '../logic/backup.js';
import { getExercises } from './exercises.js';
import { confirmDialog, toast } from './dialog.js';
import { DAILY_KEY, loadDaily } from './daily.js';
import { META_KEY, loadMeta } from './meta.js';
import { BODY_KEY, loadBody } from './body.js';
import { dayKey } from '../logic/daily.js';
import { REST_OPTIONS } from '../logic/rest.js';
import { restSecs, setRestSecs } from './rest.js';
import { loadPosture, savePosture } from './posture-store.js';
import { haptic } from '../motion.js';
import { screenOffPing, setScreenOffPing, ping, schedulePing } from '../sound.js';

const ACTIVE = 'activeWorkout';
const readActive = () => { try { return JSON.parse(localStorage.getItem(ACTIVE) ?? 'null'); } catch { return null; } };
const today = () => dayKey(); // lokalni dan, ne UTC

const LAST = 'lastBackup', SNOOZE = 'backupSnooze';
export const lastBackup = () => localStorage.getItem(LAST);
export const backupSnooze = () => localStorage.getItem(SNOOZE);
export const snoozeBackup = () => localStorage.setItem(SNOOZE, new Date().toISOString());
function backupDone() { localStorage.setItem(LAST, new Date().toISOString()); localStorage.removeItem(SNOOZE); }

/** Spremi sve podatke u datoteku. Vraća true ako korisnik nije odustao. */
export async function makeBackup() {
  const [exercises, weights, workouts, photos] = await Promise.all(['exercises', 'weights', 'workouts', 'photos'].map(s => db.getAll(s)));
  const ph = await Promise.all(photos.map(async p => ({ id: p.id, date: p.date, dataUrl: await blobToDataUrl(p.blob) })));
  const ok = await shareOrDownload(`gym-backup-${today()}.json`, buildBackup({ exercises, weights, workouts, photos: ph, activeWorkout: readActive(), daily: loadDaily(), exMeta: loadMeta(), bodyWeight: loadBody(), posture: loadPosture() }), 'application/json');
  if (ok) backupDone();
  return ok;
}

/** true = podijeljeno ili preuzeto, false = korisnik je odustao. */
async function shareOrDownload(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

const blobToDataUrl = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
const dataUrlToBlob = async url => (await fetch(url)).blob();

export async function render(c) {
  const [all, photos, workouts] = await Promise.all([getExercises(), db.getAll('photos'), db.getAll('workouts')]);
  const missing = all.filter(e => e.source === 'user' && !e.animation);
  c.innerHTML = `
    <section class="settings glass">
      <h3>Odmor između serija</h3>
      <p>Kreće kad na seriji dodirneš ✓.</p>
      <div class="chips">${REST_OPTIONS.map(n => `<button class="chip press" data-rest="${n}">${n ? `${n} s` : 'Isklj.'}</button>`).join('')}</div>
      <div class="target-row ping-row"><button class="set-check press" data-bgping aria-label="Ping s ugašenim ekranom"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><span>Ping s ugašenim ekranom (proba)<small>štedi bateriju, glazba svira dalje</small></span></div>
      <button class="btn ghost glass press" data-pingtest style="width:100%">Isprobaj ping</button>
    </section>
    <section class="settings glass">
      <h3>Animacije</h3>
      <p>${missing.length ? `${missing.length} tvojih vježbi nema animaciju. Izvezi popis i pošalji ga da se nacrtaju.` : 'Sve tvoje vježbe imaju animaciju.'}</p>
      ${missing.length ? '<button class="btn ghost glass press" data-export>Izvezi vježbe</button>' : ''}
    </section>
    <section class="settings glass">
      <h3>Backup</h3>
      <p>Sve vježbe, težine, bilješke, dnevni streak, treninzi (${workouts.length}) i slike (${photos.length})${readActive() ? ', uključujući trening u tijeku,' : ''} u jednoj datoteci. Spremi je negdje sigurno (Drive, računalo).</p>
      <p data-last></p>
      <div class="row-btns" style="margin-top:10px">
        <button class="btn primary press" data-backup>Napravi backup</button>
        <label class="btn ghost glass press file-btn">Vrati backup<input type="file" accept=".json,application/json" hidden></label>
      </div>
      <div class="error" data-msg></div>
    </section>`;

  const msg = c.querySelector('[data-msg]');
  const paintLast = () => { c.querySelector('[data-last]').textContent = `Zadnji backup: ${lastBackup() ? new Date(lastBackup()).toLocaleDateString('hr-HR') : 'još nijedan'}`; };
  paintLast();
  const chips = [...c.querySelectorAll('[data-rest]')];
  const paintRest = () => chips.forEach(b => { const on = Number(b.dataset.rest) === restSecs(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  paintRest();
  chips.forEach(b => b.addEventListener('click', () => { setRestSecs(b.dataset.rest); haptic(); paintRest(); }));
  const bg = c.querySelector('[data-bgping]'), testBtn = c.querySelector('[data-pingtest]');
  const paintBg = () => {
    bg.classList.toggle('on', screenOffPing()); bg.setAttribute('aria-pressed', String(screenOffPing()));
    testBtn.textContent = screenOffPing() ? 'Isprobaj: ugasi ekran, ping za 20 s' : 'Isprobaj ping';
  };
  paintBg();
  bg.addEventListener('click', () => { setScreenOffPing(!screenOffPing()); haptic(); paintBg(); });
  testBtn.addEventListener('click', async () => {
    if (!screenOffPing()) { ping(); return; }
    toast(await schedulePing(20, { awake: true }) ? 'Ugasi ekran – ping za 20 s' : 'Zvuk nije krenuo');
  });
  c.querySelector('[data-export]')?.addEventListener('click', () =>
    shareOrDownload(`gym-vjezbe-${today()}.txt`, exportUserExercises(missing), 'text/plain'));

  c.querySelector('[data-backup]').addEventListener('click', async () => { if (await makeBackup()) { paintLast(); toast('Backup napravljen'); } });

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
      if (r.data.exMeta) localStorage.setItem(META_KEY, JSON.stringify(r.data.exMeta));
      if (r.data.posture) savePosture(r.data.posture);
      if (r.data.bodyWeight) localStorage.setItem(BODY_KEY, JSON.stringify(r.data.bodyWeight));
      backupDone(); // podaci su upravo jednaki datoteci
    } catch {
      msg.textContent = 'Vraćanje nije uspjelo – stari podaci su ostali kakvi su bili';
      return;
    }
    await render(c);
    toast('Backup vraćen');
  });
}
