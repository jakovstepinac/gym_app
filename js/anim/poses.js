// Animacije vježbi. Koordinate 0–100 (SVG viewBox), pod je na y = 94.
// machine: statični dijelovi sprave (iza tijela)  ['line'|'rect'|'circle', ...brojevi, klasa, debljina?]
// parts:   pokretni dijelovi – stack (uteg koji se diže sa s), lever (krak od osi do točke tijela),
//          cable (sajla od kotura do točke), pad, plate (uteg/ploča), db (bučica), grip (ručka)
// frames:  ključni položaji (vidi solve.js); animacija ide naprijed-natrag.
// bend:    smjer savijanja zglobova, front: true = pogled sprijeda (obje strane jednako svijetle)

const line = (x1, y1, x2, y2, c = 'frame', w) => ['line', x1, y1, x2, y2, c, w];
const rect = (x, y, w, h, c = 'pad') => ['rect', x, y, w, h, c];
const circ = (x, y, r, c = 'metal') => ['circle', x, y, r, c];
const padLine = (x1, y1, x2, y2, w = 5) => line(x1, y1, x2, y2, 'padline', w);

const seat = (x, y, w) => [rect(x, y, w, 4), line(x + w / 2, y + 4, x + w / 2, 94), line(x + 2, 94, x + w - 2, 94)];
const tower = (x, top = 6, w = 12) => [line(x, top, x, 94), line(x + w, top, x + w, 94), line(x, top, x + w, top)];
const stack = (x, y = 40, w = 10, h = 50, lift = 12) => ({ type: 'stack', x, y, w, h, lift });

const SIDE = { la: 1, ra: 1, ll: -1, rl: -1 };
const FRONT = { la: 1, ra: -1, ll: 1, rl: -1 };
const same = (f, changes) => ({ ...f, ...changes });

// ---------------- LEGS ----------------
const squatStand = { hip: [50, 58], t: -90, lh: [55, 34.5], rh: [56, 34.5], lf: [48, 92], rf: [51, 92] };

const legExtA = { hip: [40, 62], t: -102, lh: [43, 64], rh: [44, 64], lf: [57, 80], rf: [58, 80], s: 0 };
const seatedCurlA = { hip: [38, 62], t: -98, lh: [48, 60], rh: [49, 60], lf: [73, 60], rf: [74, 60], s: 0 };
const hipMachine = [
  rect(36, 60, 28, 4), rect(40, 24, 20, 34), line(50, 64, 50, 94), line(32, 94, 68, 94),
  line(31, 60, 31, 94, 'thin'), line(69, 60, 69, 94, 'thin'), circ(34, 60, 1.8), circ(66, 60, 1.8),
];
const hipClosed = { hip: [50, 58], t: -90, lh: [37, 58], rh: [63, 58], lf: [46, 93], rf: [54, 93] };
const hipOpen = same(hipClosed, { lf: [32, 89], rf: [68, 89] });
const calfA = { hip: [48, 55], t: -90, lh: [53, 31], rh: [54, 31], lf: [48, 91], rf: [49, 91], fa: -8, s: 0 };
const rotaryA = { hip: [32, 60], t: -104, lh: [34, 62], rh: [35, 62], lf: [66, 71], rf: [67, 71], fa: -75, s: 0 };
const crunchA = { hip: [40, 62], t: -100, lh: [39, 32], rh: [40, 32], lf: [56, 89], rf: [57, 89], s: 0 };

// ---------------- PUSH ----------------
const chestPressA = { hip: [38, 62], t: -98, lh: [52, 42], rh: [53, 42], lf: [55, 93], rf: [56, 93], s: 0 };
const benchA = { hip: [52, 60], t: 180, lh: [30, 50], rh: [32, 50], lf: [65, 92], rf: [67, 92] };
const flyMachine = [
  rect(36, 60, 28, 4), line(50, 64, 50, 94), line(32, 94, 68, 94),
  line(28, 12, 72, 12), line(28, 12, 28, 94), line(72, 12, 72, 94), circ(38, 16, 2.2), circ(62, 16, 2.2),
];
const flyWide = { hip: [50, 58], t: -90, lh: [24, 36], rh: [76, 36], lf: [42, 91], rf: [58, 91] };
const flyClosed = same(flyWide, { lh: [46, 40], rh: [54, 40] });
const flyParts = [
  { type: 'lever', pivot: [38, 16], to: 'lHand' }, { type: 'lever', pivot: [62, 16], to: 'rHand' },
  { type: 'grip', at: ['lHand', 'rHand'], front: true },
];
const shoulderA = { hip: [38, 62], t: -96, lh: [42, 34], rh: [43, 34], lf: [55, 93], rf: [56, 93], s: 0 };
const latA = { hip: [50, 58], t: -90, lh: [44, 58], rh: [56, 58], lf: [45, 93], rf: [55, 93] };
const pushdownA = { hip: [48, 58], t: -82, lh: [60, 40], rh: [61, 40], lf: [45, 93], rf: [50, 93], s: 0 };
const pushdownMachine = [...tower(74), line(64, 6, 74, 6), circ(66, 8, 2.2)];
const overheadA = { hip: [50, 60], t: -45, lh: [60, 34], rh: [61, 34], lf: [40, 93], rf: [63, 93], s: 0 };

// ---------------- PULL ----------------
const pulldownSeat = [...seat(32, 64, 24), rect(50, 58, 11, 4), line(61, 60, 72, 60, 'thin')];
const vtA = { hip: [44, 62], t: -94, lh: [50, 13], rh: [51, 13], lf: [60, 92], rf: [61, 92], s: 0 };
const latPullA = { hip: [44, 62], t: -92, lh: [47, 13], rh: [48, 13], lf: [60, 92], rf: [61, 92], s: 0 };
const lowRowA = { hip: [36, 62], t: -90, lh: [62, 46], rh: [63, 46], lf: [56, 82], rf: [57, 82], s: 0 };
const oneArmRowA = { hip: [44, 60], t: -80, lh: [52, 58], rh: [72, 44], lf: [36, 93], rf: [53, 93], s: 0 };
const dbRowA = { hip: [36, 58], t: -8, lh: [66, 72], rh: [62, 82], lf: [28, 72], rf: [32, 93] };
const hyperA = { hip: [49, 48], t: 78, lh: [50, 67], rh: [51, 67], lf: [24, 74], rf: [25, 74] };
const armCurlA = { hip: [36, 64], t: -85, lh: [60, 55], rh: [61, 55], lf: [56, 92], rf: [57, 92], s: 0 };
const standCurlA = { hip: [48, 58], t: -90, lh: [51, 59], rh: [52, 59], lf: [45, 93], rf: [50, 93], s: 0 };
const curlUp = { lh: [54, 34], rh: [55, 34] };
const cableColumn = [...tower(76), circ(73, 90, 2.2)];
const wristA = { hip: [38, 62], t: -68, lh: [60, 58], rh: [61, 58], lf: [56, 92], rf: [57, 92], ha: 55 };

export const POSES = {
  // ===== Noge =====
  'cucanj-sprava': {
    bend: SIDE,
    machine: [line(52, 4, 52, 94, 'metal'), line(46, 4, 58, 4), line(40, 94, 64, 94), rect(42, 92, 20, 2, 'body')],
    parts: [{ type: 'plate', at: { at: 'neck', dx: -4, dy: -1 }, r: 5 }],
    frames: [squatStand, same(squatStand, { hip: [38, 74], t: -58, lh: [55, 57], rh: [56, 57] })],
  },
  iskoraci: {
    bend: SIDE,
    parts: [{ type: 'db', at: ['lHand', 'rHand'], front: true }],
    frames: [
      { hip: [50, 62], t: -90, lh: [49, 62], rh: [51, 62], lf: [34, 93], rf: [62, 93] },
      { hip: [49, 74], t: -90, lh: [48, 74], rh: [50, 74], lf: [34, 93], rf: [62, 93] },
    ],
  },
  'leg-extension': {
    bend: SIDE,
    machine: [...seat(28, 64, 28), padLine(32, 62, 26, 32), line(20, 20, 20, 94), line(20, 20, 30, 20), circ(58, 62, 2.6)],
    parts: [stack(5, 44, 10, 48, 14), { type: 'lever', pivot: [58, 62], to: 'rFoot', pad: true, front: true }],
    frames: [legExtA, same(legExtA, { lf: [75, 58], rf: [76, 58], s: 1 })],
  },
  'leg-curl': {
    bend: SIDE,
    machine: [...seat(26, 64, 28), padLine(30, 62, 25, 32), rect(47, 53, 13, 4), line(53, 53, 53, 40, 'thin'), line(20, 20, 20, 94), line(20, 20, 53, 20, 'thin'), line(53, 20, 53, 40, 'thin')],
    parts: [stack(5, 44, 10, 48, 12), { type: 'lever', pivot: [57, 62], to: 'rFoot', pad: true, front: true }],
    frames: [seatedCurlA, same(seatedCurlA, { lf: [48, 78], rf: [49, 78], s: 1 })],
  },
  abductor: {
    bend: FRONT, front: true,
    machine: hipMachine,
    parts: [{ type: 'pad', at: { at: 'lKnee', dx: -4 }, w: 4, h: 11, front: true }, { type: 'pad', at: { at: 'rKnee', dx: 4 }, w: 4, h: 11, front: true }],
    frames: [hipClosed, hipOpen],
  },
  adductor: {
    bend: FRONT, front: true,
    machine: hipMachine,
    parts: [{ type: 'pad', at: { at: 'lKnee', dx: 4 }, w: 4, h: 11, front: true }, { type: 'pad', at: { at: 'rKnee', dx: -4 }, w: 4, h: 11, front: true }],
    frames: [hipOpen, hipClosed],
  },
  listovi: {
    bend: SIDE,
    machine: [line(38, 8, 38, 94, 'metal'), line(34, 8, 42, 8), line(30, 94, 66, 94), rect(52, 91, 13, 3, 'body')],
    parts: [stack(8, 40, 11, 52, 6), { type: 'pad', at: { at: 'neck', dx: 1, dy: -2.5 }, w: 13, h: 4, front: true }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [calfA, same(calfA, { hip: [48, 49], lh: [53, 25], rh: [54, 25], lf: [48, 85], rf: [49, 85], fa: 55, s: 1 })],
  },
  'rotary-calf': {
    bend: SIDE,
    machine: [...seat(20, 62, 26), padLine(24, 60, 16, 30), line(70, 74, 70, 94), line(46, 94, 80, 94)],
    parts: [stack(84, 44, 10, 48, 8), { type: 'lever', pivot: [67, 71], to: 'rToe', width: 3.5, front: true }],
    frames: [rotaryA, same(rotaryA, { fa: -25, s: 1 })],
  },
  // ===== Trbuh =====
  'ab-crunch': {
    bend: SIDE,
    machine: [...seat(28, 64, 26), line(58, 94, 58, 84, 'thin'), circ(59, 85, 2.8, 'pad'), line(26, 8, 26, 94), line(26, 8, 34, 8)],
    parts: [stack(80, 40, 10, 50, 10), { type: 'lever', pivot: [30, 12], to: 'rHand', pad: true, front: true }],
    frames: [crunchA, same(crunchA, { t: -58, lh: [57, 38], rh: [58, 38], s: 1 })],
  },

  // ===== Prsa =====
  'push-masina': {
    bend: SIDE,
    machine: [...seat(26, 64, 26), padLine(30, 62, 25, 32), line(20, 10, 48, 10), line(20, 10, 20, 94), circ(46, 10, 2.4)],
    parts: [stack(5, 40, 10, 52, 12), { type: 'lever', pivot: [46, 10], to: 'rHand' }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [chestPressA, same(chestPressA, { lh: [62, 40], rh: [63, 40], s: 1 })],
  },
  'bench-bucice': {
    bend: SIDE,
    machine: [rect(14, 64, 56, 4), line(20, 68, 20, 94), line(64, 68, 64, 94)],
    parts: [{ type: 'db', at: ['lHand', 'rHand'], front: true }],
    frames: [benchA, same(benchA, { lh: [27, 35], rh: [29, 35] })],
  },
  'chest-fly': {
    bend: FRONT, front: true,
    machine: [...flyMachine, rect(40, 24, 20, 34)],
    parts: flyParts,
    frames: [flyWide, flyClosed],
  },
  // ===== Ramena =====
  'shoulder-press': {
    bend: SIDE,
    machine: [...seat(26, 64, 26), padLine(30, 62, 27, 32), line(20, 6, 20, 94), line(20, 6, 34, 6), circ(24, 54, 2.4)],
    parts: [stack(5, 40, 10, 52, 12), { type: 'lever', pivot: [24, 54], to: 'rHand' }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [shoulderA, same(shoulderA, { lh: [37, 11], rh: [38, 11], s: 1 })],
  },
  'lateral-raise': {
    bend: FRONT, front: true,
    parts: [{ type: 'db', at: ['lHand', 'rHand'], front: true }],
    frames: [latA, same(latA, { lh: [23, 33], rh: [77, 33] })],
  },
  'bocno-vucenje-kabla': {
    bend: FRONT, front: true,
    machine: [...tower(12, 8, 10), circ(24, 90, 2.2)],
    parts: [stack(13, 40, 8, 44, 10), { type: 'cable', from: [24, 90], to: ['rHand'] }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [
      { hip: [52, 58], t: -90, lh: [27, 42], rh: [46, 58], lf: [46, 93], rf: [58, 93], s: 0 },
      { hip: [52, 58], t: -90, lh: [27, 42], rh: [79, 33], lf: [46, 93], rf: [58, 93], s: 1 },
    ],
  },
  // ===== Triceps =====
  pushdown: {
    bend: SIDE,
    machine: pushdownMachine,
    parts: [stack(76, 40, 10, 52, 10), { type: 'cable', from: [66, 9], to: ['rHand'] }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [pushdownA, same(pushdownA, { lh: [52, 60], rh: [53, 60], s: 1 })],
  },
  'triceps-kabel-45': {
    bend: SIDE,
    machine: [...tower(12), circ(26, 50, 2.2)],
    parts: [stack(13, 36, 10, 56, 10), { type: 'cable', from: [26, 50], to: ['rHand'] }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [overheadA, same(overheadA, { lh: [80, 17], rh: [81, 17], s: 1 })],
  },
  'jednorucni-pushdown': {
    bend: SIDE,
    machine: pushdownMachine,
    parts: [stack(76, 40, 10, 52, 8), { type: 'cable', from: [66, 9], to: ['rHand'] }],
    frames: [same(pushdownA, { lh: [49, 58] }), same(pushdownA, { lh: [49, 58], rh: [53, 60], s: 1 })],
  },

  // ===== Leđa =====
  'vertical-traction': {
    bend: SIDE,
    machine: [...pulldownSeat, line(72, 6, 72, 94), line(24, 6, 72, 6), circ(30, 8, 2.4)],
    parts: [stack(76, 40, 10, 52, 12), { type: 'lever', pivot: [30, 8], to: 'rHand' }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [vtA, same(vtA, { lh: [50, 36], rh: [51, 36], s: 1 })],
  },
  'lat-pulldown': {
    bend: SIDE,
    machine: [...pulldownSeat, ...tower(76, 4), line(40, 4, 76, 4), circ(48, 5, 2), circ(74, 5, 2)],
    parts: [stack(77, 40, 10, 52, 12), { type: 'cable', from: [48, 6], to: ['rHand'] }, { type: 'grip', at: ['rHand'], r: 2.8, front: true }],
    frames: [latPullA, same(latPullA, { t: -102, lh: [45, 38], rh: [46, 38], s: 1 })],
  },
  'low-row': {
    bend: SIDE,
    machine: [...seat(26, 64, 22), rect(45, 32, 5, 20), line(47.5, 52, 52, 94), line(48, 94, 82, 94), rect(53, 82, 9, 3, 'body'), circ(72, 86, 2.4)],
    parts: [stack(84, 40, 10, 52, 12), { type: 'lever', pivot: [72, 86], to: 'rHand' }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [lowRowA, same(lowRowA, { lh: [44, 48], rh: [45, 48], s: 1 })],
  },
  'jednorucno-vucenje': {
    bend: SIDE,
    machine: [...tower(80), circ(78, 46, 2.2)],
    parts: [stack(81, 30, 10, 60, 10), { type: 'cable', from: [78, 46], to: ['rHand'] }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [oneArmRowA, same(oneArmRowA, { rh: [50, 52], s: 1 })],
  },
  'veslanje-bucica': {
    bend: { ...SIDE, la: -1 },
    machine: [rect(24, 72, 54, 4), line(30, 76, 30, 94), line(72, 76, 72, 94)],
    parts: [{ type: 'db', at: ['rHand'], front: true }],
    frames: [dbRowA, same(dbRowA, { rh: [54, 64] })],
  },
  'back-fly': {
    bend: FRONT, front: true,
    machine: [...flyMachine, rect(42, 34, 16, 22)],
    parts: flyParts,
    frames: [flyClosed, flyWide],
  },
  hiperekstenzija: {
    bend: { ...SIDE, la: -1, ra: -1 },
    machine: [line(14, 94, 70, 94), line(22, 94, 44, 58), line(23, 80, 23, 94), rect(16, 77, 12, 3, 'body'), circ(23, 71, 2.8, 'pad'), padLine(42, 58, 52, 48, 5)],
    parts: [{ type: 'plate', at: 'rHand', r: 4, front: true }],
    frames: [hyperA, same(hyperA, { t: -44, lh: [65, 37], rh: [66, 37] })],
  },
  // ===== Biceps =====
  'arm-curl': {
    bend: SIDE,
    machine: [...seat(24, 66, 26), padLine(42, 49, 56, 58, 5), line(52, 58, 52, 94), line(36, 94, 60, 94), circ(50, 47, 2.4)],
    parts: [stack(78, 40, 10, 52, 10), { type: 'lever', pivot: [50, 47], to: 'rHand' }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [armCurlA, same(armCurlA, { lh: [47, 32], rh: [48, 32], s: 1 })],
  },
  'cable-curl': {
    bend: SIDE,
    machine: cableColumn,
    parts: [stack(77, 40, 10, 48, 10), { type: 'cable', from: [73, 90], to: ['rHand'] }, { type: 'grip', at: ['rHand'], r: 2.6, front: true }],
    frames: [standCurlA, same(standCurlA, { ...curlUp, s: 1 })],
  },
  // leđima prema mašini (stup lijevo), sajla s najniže pozicije ide između nogu do šipke
  'curl-kroz-noge': {
    bend: SIDE,
    machine: [...tower(10), circ(25, 91, 2.2)],
    parts: [stack(11, 40, 10, 48, 10), { type: 'cable', from: [25, 91], to: ['rHand'] }, { type: 'grip', at: ['rHand'], r: 2.6, front: true }],
    frames: [
      { hip: [53, 58], t: -86, lh: [55, 58], rh: [56, 58], lf: [47, 93], rf: [55, 93], s: 0 },
      { hip: [53, 58], t: -86, lh: [58, 36], rh: [59, 36], lf: [47, 93], rf: [55, 93], s: 1 },
    ],
  },
  'hammer-curl': {
    bend: SIDE,
    parts: [{ type: 'db', at: ['lHand', 'rHand'], front: true }],
    frames: [same(standCurlA, { lh: [50, 59] }), same(standCurlA, curlUp)],
  },
  'obrnuti-cable-curl': {
    bend: SIDE,
    machine: cableColumn,
    parts: [stack(77, 40, 10, 48, 8), { type: 'cable', from: [73, 90], to: ['rHand'] }, { type: 'grip', at: ['rHand'], front: true }],
    frames: [same(standCurlA, { lh: [49, 58] }), same(standCurlA, { lh: [49, 58], rh: [55, 34], s: 1 })],
  },
  'curl-bucice': {
    bend: SIDE,
    parts: [{ type: 'db', at: ['lHand', 'rHand'], front: true }],
    frames: [
      same(standCurlA, { lh: [50, 59], rh: [55, 34] }),
      same(standCurlA, { lh: [50, 59], rh: [52, 59] }),
      same(standCurlA, { lh: [54, 34], rh: [52, 59] }),
    ],
  },
  // ===== Podlaktica =====
  'wrist-curl': {
    bend: SIDE,
    machine: [rect(22, 64, 32, 4), line(26, 68, 26, 94), line(50, 68, 50, 94)],
    parts: [{ type: 'plate', at: 'rFinger', r: 4.5, front: true }],
    frames: [wristA, same(wristA, { ha: -40 })],
  },
  // ===== Dnevni izazov (doma, bez sprava) =====
  // sklek: tijelo ravno, okreće se oko stopala; šake ostaju na podu
  sklekovi: {
    bend: { ...SIDE, la: -1, ra: -1 },
    machine: [],
    frames: [
      { hip: [40.1, 76.7], t: -27, lh: [64, 93], rh: [65, 93], lf: [8, 93], rf: [9, 93] },
      { hip: [43.4, 86.8], t: -10, lh: [64, 93], rh: [65, 93], lf: [8, 93], rf: [9, 93] },
    ],
  },
  // plank na podlakticama: laktovi ispod ramena, tijelo ravno (lagano disanje)
  plank: {
    bend: { ...SIDE, la: -1, ra: -1 },
    machine: [],
    frames: [
      { hip: [43.1, 84.9], t: -13, lh: [82, 93], rh: [83, 93], lf: [8, 93], rf: [9, 93] },
      { hip: [43.1, 85.4], t: -12.4, lh: [82, 93], rh: [83, 93], lf: [8, 93], rf: [9, 93] },
    ],
  },
  // trbušnjak na podu: stopala miruju, gornji dio tijela se podiže
  trbusnjaci: {
    bend: { ...SIDE, la: -1, ra: -1 },
    machine: [],
    frames: [
      { hip: [50, 91], t: 180, lh: [50, 84], rh: [51, 84], lf: [74, 93], rf: [75, 93] },
      { hip: [50, 91], t: 226, lh: [57, 77], rh: [58, 77], lf: [74, 93], rf: [75, 93] },
    ],
  },
  cucnjevi: {
    bend: SIDE,
    machine: [],
    frames: [
      { hip: [50, 58], t: -90, lh: [62, 54], rh: [63, 54], lf: [48, 93], rf: [51, 93] },
      { hip: [36, 77], t: -62, lh: [74, 53], rh: [75, 53], lf: [48, 93], rf: [51, 93] },
    ],
  },
  'iskoraci-doma': {
    bend: SIDE,
    machine: [],
    frames: [
      { hip: [50, 62], t: -90, lh: [56, 60], rh: [57, 60], lf: [34, 93], rf: [62, 93] },
      { hip: [49, 74], t: -90, lh: [55, 72], rh: [56, 72], lf: [34, 93], rf: [62, 93] },
    ],
  },
  // zgib sprijeda: široki hvat, brada iznad šipke
  zgibovi: {
    bend: { la: -1, ra: 1, ll: 1, rl: -1 },
    front: true,
    machine: [line(18, 8, 82, 8, 'metal', 2.4), line(20, 8, 20, 94), line(80, 8, 80, 94)],
    frames: [
      { hip: [50, 58], t: -90, lh: [36, 8], rh: [64, 8], lf: [47, 92], rf: [53, 92] },
      { hip: [50, 40], t: -90, lh: [36, 8], rh: [64, 8], lf: [47, 74], rf: [53, 74] },
    ],
  },
};
