// Mekani ton na kraju odmora i štoperice. Samo Web Audio: miješa se s glazbom iz drugih aplikacija,
// dok bi <audio> zapis Androidu bio "svirač" i pauzirao je.
const NOTES = [[587.3, 0], [784, 0.16]], LENGTH = 0.9, VOLUME = 0.5;

let ctx = null, armed = null; // armed = { at, nodes }

/** Zovi na dodir korisnika – preglednik tek tada dopušta zvuk. */
export function primeSound() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {}
}

async function ready() {
  if (navigator.userActivation?.hasBeenActive === false) return false;
  for (let attempt = 0; attempt < 2; attempt++) {
    primeSound();
    for (let i = 0; ctx && ctx.state !== 'running' && i < 10; i++) await new Promise(r => setTimeout(r, 50));
    if (ctx?.state === 'running') return true;
    ctx?.close().catch(() => {}); // zapeo (poziv, promjena slušalica): probaj s novim
    ctx = null;
  }
  return false;
}

let turn = 0;
/**
 * Zakaži ton za `seconds` sekundi; vrijeme mjeri zvučni sustav pa ne ovisi o usporenim tajmerima.
 * awake = nečujan signal do tada; pomaže ako se ekran ipak ugasi, ali Android to ne jamči.
 */
export async function schedulePing(seconds, { awake = false } = {}) {
  drop();
  const mine = ++turn, due = Date.now() + seconds * 1000;
  if (!await ready() || mine !== turn) return false;
  const at = ctx.currentTime + Math.max(0.03, (due - Date.now()) / 1000), nodes = [];
  const tone = (hz, from, to, shape) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = hz;
    shape(gain.gain);
    osc.connect(gain).connect(ctx.destination);
    osc.start(from); osc.stop(to);
    nodes.push(osc);
    return osc;
  };
  if (awake) tone(30, ctx.currentTime, at, g => { g.value = 0.0008; });
  let end;
  for (const [hz, delay] of NOTES) {
    const t = at + delay;
    end = tone(hz, t, t + LENGTH, g => {
      g.setValueAtTime(0.0001, t);
      g.linearRampToValueAtTime(VOLUME, t + 0.03);
      g.exponentialRampToValueAtTime(0.0001, t + LENGTH);
    });
  }
  armed = { at, nodes };
  end.onended = () => { if (mine === turn) cancelPing(); };
  return true;
}
export const ping = () => schedulePing(0);

function drop() {
  armed?.nodes.forEach(n => { try { n.stop(); } catch {} });
  armed = null;
}
/** Makni zakazani ton i pusti zvučni sustav da miruje (baterija). */
export function cancelPing() {
  turn++;
  drop();
  ctx?.suspend().catch(() => {});
}
/** Je li zakazani ton stvarno krenuo na vrijeme (npr. poziv može zaustaviti zvuk). */
export const pingStarted = () => !!armed && ctx.state === 'running' && ctx.currentTime > armed.at - 0.5;

// Android ne jamči zvuk web-aplikacije s ugašenim ekranom, pa se za odmora ekran zatamni, a ostane budan.
const DARK_KEY = 'pingScreenOff'; // ključ je ostao iz v13
export const darkRest = () => localStorage.getItem(DARK_KEY) === '1';
export const setDarkRest = on => localStorage.setItem(DARK_KEY, on ? '1' : '0');
