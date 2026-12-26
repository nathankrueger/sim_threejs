// Legends printed on the dash and wheel keys, drawn as strokes in a 100-wide box centred on the label
// (0119 shows them lit at night, 5490 and 5488 by day). Each is drawn twice, as print and as light: colours come from INK (dash-kit.js).
import { INK } from './dash-kit.js';
/** icon in a box `vw` units wide / `vh` high, origin in the middle */
const I = (vw, vh, f) => (c, W, H) => { const k = Math.min(W / vw, H / vh); c.translate(W / 2, H / 2); c.scale(k, k); c.lineWidth = 6; f(c); };
const L = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const P = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const T = (c, s, x, y, px, w = 600) => { c.font = `${w} ${px}px Arial`; c.fillText(s, x, y); };
const arc = (c, x, y, r, a = 0, b = 7) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const col = (c, k) => { c.strokeStyle = c.fillStyle = k; };
const text = (...lines) => (c, W, H) => { let px = Math.min(H / lines.length * 0.86, W / Math.max(...lines.map((l) => l.length)) * 1.55); c.font = `600 ${px}px Arial`; px *= Math.min(1, W * 0.96 / Math.max(...lines.map((l) => c.measureText(l).width || 1))); lines.forEach((l, i) => T(c, l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * px * 1.04 + 1, px)); };
const beam = (c, x, s) => { c.beginPath(); c.arc(x, 0, 20, -1.45, 1.45); c.closePath(); c.stroke(); for (let i = -1; i < 2; i++) L(c, x - 12, i * 14, x - 44, i * 14 + s); };
const seat = (c) => { c.beginPath(); c.moveTo(-14, -34); c.quadraticCurveTo(-4, -8, -6, 16); c.lineTo(24, 20); c.lineTo(26, 32); c.lineTo(-16, 30); c.quadraticCurveTo(-24, -4, -26, -32); c.closePath(); c.stroke(); };
const wave = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 7 * s, y - 7, x - 7 * s, y - 15, x, y - 22); c.stroke(); };
const car = (c) => { c.beginPath(); c.moveTo(-30, 6); c.lineTo(-26, -8); c.lineTo(-14, -20); c.lineTo(14, -20); c.lineTo(26, -8); c.lineTo(30, 6); c.closePath(); c.stroke(); };
const wind = (c) => { c.beginPath(); c.moveTo(-34, 22); c.lineTo(-28, -14); c.quadraticCurveTo(0, -26, 28, -14); c.lineTo(34, 22); c.quadraticCurveTo(0, 10, -34, 22); c.stroke(); for (const x of [-13, 0, 13]) wave(c, x, 26, 1); };
const ceiling = (c, rays) => { c.lineWidth = 6; L(c, -34, -24, 34, -24); c.beginPath(); c.moveTo(-22, -24); c.quadraticCurveTo(0, 6, 22, -24); c.stroke(); for (const [x, dx] of rays) L(c, x, 2 - Math.abs(x) * 0.35, x + dx * 1.6, 26 - Math.abs(x) * 0.45); };
const truckI = (c) => { L(c, -42, 12, -42, -8, -20, -8, -12, -24, 8, -24, 14, -8, 42, -8, 42, 12, -42, 12); arc(c, -24, 14, 7); arc(c, 24, 14, 7); };
const spk = (c) => { P(c, -34, -10, -22, -10, -6, -24, -6, 24, -22, 10, -34, 10); c.stroke(); };

export const ICON = {
  hazard: I(100, 78, (c) => { col(c, INK.red); c.lineWidth = 7; P(c, 0, -32, 36, 28, -36, 28); c.stroke(); P(c, 0, -12, 17, 18, -17, 18); c.stroke(); }),
  camera: I(100, 78, (c) => { L(c, -26, -16, 14, -16, 14, 16, -26, 16, -26, -16); P(c, 14, -4, 30, -14, 30, 14, 14, 4); c.stroke(); }),
  traction: I(120, 78, (c) => { c.translate(-22, -8); c.scale(0.9, 0.9); car(c); c.lineWidth = 5; c.beginPath(); c.moveTo(-20, 14); c.bezierCurveTo(-6, 22, -32, 32, -14, 40); c.moveTo(14, 14); c.bezierCurveTo(28, 22, 2, 32, 20, 40); c.stroke(); T(c, 'OFF', 58, 12, 24); }),
  prev: I(100, 64, (c) => { c.lineWidth = 5; L(c, -30, -16, -30, 16); for (const x of [-26, 2]) { P(c, x + 24, -16, x + 24, 16, x, 0); c.stroke(); } }),
  next: I(100, 64, (c) => { c.lineWidth = 5; L(c, 30, -16, 30, 16); for (const x of [26, -2]) { P(c, x - 24, -16, x - 24, 16, x, 0); c.stroke(); } }),
  play: I(100, 64, (c) => { c.lineWidth = 5; P(c, -26, -16, -26, 16, 0, 0); c.stroke(); L(c, 12, -16, 12, 16); L(c, 24, -16, 24, 16); }),
  maxdef: I(150, 78, (c) => { T(c, 'MAX', -40, 0, 27); c.translate(34, -2); c.lineWidth = 5; wind(c); }),
  reardef: I(150, 78, (c) => { T(c, 'REAR', -38, 0, 25); c.translate(38, -2); c.lineWidth = 5; c.strokeRect(-26, -20, 52, 36); for (const x of [-12, 0, 12]) wave(c, x, 26, 1); }),
  airdir: I(110, 78, (c) => { c.lineWidth = 5; arc(c, 6, -24, 9); L(c, 6, -12, 0, 14, 24, 16, 32, 32); L(c, -34, -10, -12, -10); L(c, -20, -18, -11, -10, -20, -2); L(c, -34, 26, -6, 28); L(c, -14, 20, -5, 28, -14, 36); }),
  auto: text('AUTO'), ac: text('A/C'), maxac: text('MAX', 'A/C'),
  recirc: I(110, 78, (c) => { c.lineWidth = 5; car(c); c.beginPath(); c.moveTo(14, 26); c.lineTo(-16, 26); c.quadraticCurveTo(-30, 26, -30, 14); c.stroke(); L(c, 6, 18, 15, 26, 6, 34); }),
  heatwheel: I(100, 78, (c) => { c.lineWidth = 5; arc(c, -8, 0, 24); arc(c, -8, 0, 6); L(c, -32, 0, -14, 0); L(c, -2, 0, 16, 0); L(c, -8, 6, -8, 24); for (const y of [12, 30]) wave(c, 30, y, 1); }),
  seatheat: I(100, 78, (c) => { col(c, INK.red); c.lineWidth = 6; seat(c); wave(c, 10, 8, 1); wave(c, 22, 8, 1); }),
  seatheat2: I(100, 78, (c) => { col(c, INK.red); c.lineWidth = 6; seat(c); wave(c, 10, 8, 1); wave(c, 22, 8, 1); }),
  seatvent: I(100, 78, (c) => { col(c, INK.blue); c.lineWidth = 6; seat(c); for (const y of [-20, -8, 4]) L(c, 8, y, 28, y); }),
  seatvent2: I(100, 78, (c) => { col(c, INK.blue); c.lineWidth = 6; seat(c); for (const y of [-20, -8, 4]) L(c, 8, y, 28, y); }),
  fan: I(230, 58, (c) => { col(c, '#33363b'); P(c, -84, -10, -56, -10, -70, 12); c.fill(); P(c, 84, 12, 56, 12, 70, -10); c.fill(); c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.save(); c.rotate((i * 2 * Math.PI) / 3); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-16, -10, -10, -26, 6, -24); c.bezierCurveTo(12, -16, 8, -6, 0, 0); c.fill(); c.restore(); } }),
  vol: (c, W, H) => { c.translate(W / 2, H / 2); c.lineWidth = 4; T(c, 'VOL', 0, -12, 27); arc(c, 0, 20, 10, -0.9, 4.04); L(c, 0, 6, 0, 18); },
  tune: (c, W, H) => T(c, 'TUNE', W / 2, H / 2 + 1, 27),
  dualL: (c, W, H) => { c.translate(W / 2, H / 2); c.lineWidth = 5; arc(c, 0, 1, 12, -0.9, 4.04); L(c, 0, -15, 0, -3); c.lineWidth = 7; c.strokeStyle = INK.blue; arc(c, 0, 0, 56, Math.PI - 0.75, Math.PI + 0.55); c.strokeStyle = INK.red; arc(c, 0, 0, 56, -0.55, 0.75); },
  dualR: (c, W, H) => { c.translate(W / 2, H / 2); T(c, 'DUAL', 0, 1, 25); c.lineWidth = 7; c.strokeStyle = INK.blue; arc(c, 0, 0, 56, Math.PI - 0.75, Math.PI + 0.55); c.strokeStyle = INK.red; arc(c, 0, 0, 56, -0.55, 0.75); },
  h2: text('2H'), h4: text('4H'), l4: text('4L'),
  /** exhaust brake: a puff out of a pipe in a ring between two brackets (manual, p. 258; 5490, 0119); rear locker: propeller shaft, two axles, a cross under the rear one (p. 235, 247) */
  exh: I(104, 92, (c) => { c.lineWidth = 6; arc(c, 0, 0, 27); arc(c, 0, 0, 41, 2.45, 3.83); arc(c, 0, 0, 41, -0.69, 0.69); c.lineWidth = 5; L(c, -16, -5, -7, -5); L(c, -16, 6, -7, 6); c.beginPath(); c.arc(0, -5, 5, 2.6, 5.4); c.arc(9, -6, 6, 3.8, 7.2); c.arc(11, 5, 5, -0.9, 2.2); c.arc(1, 7, 5, 0.4, 3.4); c.stroke(); }),
  locker: I(84, 84, (c) => { c.lineWidth = 6; for (const y of [-26, 10]) { L(c, -20, y, 20, y); for (const x of [-20, 20]) { c.lineWidth = 10; L(c, x, y - 7, x, y + 7); c.lineWidth = 6; } } L(c, 0, -26, 0, 10); L(c, -9, 22, 9, 38); L(c, 9, 22, -9, 38); }),
  driveMode: (c, W, H) => { T(c, 'DRIVE', W / 2, H / 2 - 12, 25); T(c, 'MODE', W / 2, H / 2 + 14, 25); },
  trailerKnob: I(100, 100, (c) => { c.strokeStyle = 'rgba(200,204,210,0.75)'; c.lineWidth = 5; arc(c, 0, 0, 32, 0.9, 5.4); c.strokeRect(-14, -12, 26, 18); L(c, 12, 2, 24, 2); arc(c, -2, 10, 5); }),
  glovebox: I(110, 80, (c) => { c.strokeStyle = 'rgba(150,154,160,0.85)'; c.lineWidth = 5; P(c, -34, -26, 34, -22, 38, 14, -30, 16); c.stroke(); L(c, -30, 16, -40, 24, -34, -26); L(c, -6, 4, 8, 4); L(c, -20, 26, 28, 26); }),
  descent: I(100, 88, (c) => { c.lineWidth = 6; L(c, -40, -6, 40, 34); c.save(); c.rotate(0.46); c.translate(-2, -22); c.scale(0.62, 0.62); truckI(c); c.restore(); }),
  // overhead console, after the drawings on p. 118 of the manual: a lamp with rays to its own side, all lamps, the lamp that follows the doors
  mapLeft: I(100, 84, (c) => ceiling(c, [[-10, 2], [2, 4]])), mapRight: I(100, 84, (c) => ceiling(c, [[10, 2], [-2, 4]])), allLamps: I(100, 84, (c) => ceiling(c, [[-22, -6], [-12, -3], [0, 0], [12, 3], [22, 6]])),
  doorLamp: I(100, 84, (c) => { c.lineWidth = 5; c.strokeRect(-20, -26, 40, 24); L(c, -8, -14, 8, -14); for (let i = -2; i < 3; i++) for (let j = 0; j < 3; j++) c.fillRect(i * 8 - 2, 6 + j * 9, 4, 4); }),
  /** the amber sign beside PASSENGER AIRBAG while nobody sits there: a small seated figure, a framed field and a round sign (0119; what is inside the two is blurred there) */
  airbagOff: (c, W, H) => { col(c, INK.amber); const at = (x, k, f) => { c.save(); c.translate(x, H / 2); c.scale(k, k); f(); c.restore(); }; at(30, 0.62, () => { c.lineWidth = 7; seat(c); c.beginPath(); c.arc(2, -34, 8, 0, 7); c.fill(); }); at(132, 1, () => { c.beginPath(); c.roundRect(-24, -21, 42, 42, 6); c.fill(); c.fillStyle = 'rgba(40,16,0,0.75)'; c.fillRect(-9, -8, 12, 16); }); at(180, 1, () => { c.lineWidth = 9; arc(c, 0, 0, 18); L(c, -11, 11, 11, -11); }); },
  // lamp switch panel
  lampSun: I(100, 100, (c) => { c.lineWidth = 8; arc(c, 0, 0, 17); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; L(c, Math.cos(a) * 29, Math.sin(a) * 29, Math.cos(a) * 41, Math.sin(a) * 41); } }),
  fog: I(110, 90, (c) => { c.lineWidth = 6; c.translate(8, 0); beam(c, 6, 0); c.beginPath(); c.moveTo(-26, -28); c.bezierCurveTo(-34, -12, -18, 4, -28, 28); c.stroke(); }),
  cargoLamp: I(110, 110, (c) => { c.lineWidth = 5; c.translate(0, 8); truckI(c); L(c, -30, -16, -40, -26); L(c, -22, -20, -24, -32); }),
  tailgate: I(110, 110, (c) => { c.lineWidth = 5; c.translate(0, -10); truckI(c); T(c, '2x', -8, 40, 30); }),
  lampPos: (c, W, H) => { c.lineWidth = 4; const y = (i) => 32 + i * 62; arc(c, W / 2 + 6, y(0), 14); c.save(); c.translate(W / 2 + 6, y(1)); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 9, 0, 9, s > 0 ? -1.5 : 1.65, s > 0 ? 1.5 : 4.65); c.closePath(); c.stroke(); for (let i = -1; i < 2; i++) L(c, s * 24, i * 7, s * 32, i * 9); } c.restore(); c.save(); c.translate(W / 2 + 12, y(2)); c.scale(0.62, 0.62); beam(c, 8, 8); c.restore(); T(c, 'A', W - 14, y(2) + 2, 20); c.save(); c.translate(W / 2 + 12, y(3)); c.scale(0.62, 0.62); beam(c, 8, 8); c.restore(); c.fillStyle = INK.amber; c.fillRect(2, y(2) - 4, 12, 8); },
  dimUp: I(100, 96, (c) => { T(c, '+', -26, -24, 40); c.lineWidth = 5; arc(c, 6, 14, 12, 3.4, 6.0); for (let i = 0; i < 5; i++) { const a = 3.5 + i * 0.6; L(c, 6 + Math.cos(a) * 20, 14 + Math.sin(a) * 20, 6 + Math.cos(a) * 29, 14 + Math.sin(a) * 29); } }),
  dimDn: I(100, 96, (c) => { T(c, '−', -26, -24, 40); c.lineWidth = 5; arc(c, 6, 14, 12, 3.4, 6.0); for (let i = 0; i < 5; i++) { const a = 3.5 + i * 0.6; L(c, 6 + Math.cos(a) * 20, 14 + Math.sin(a) * 20, 6 + Math.cos(a) * 29, 14 + Math.sin(a) * 29); } }),
  spotLeft: I(110, 96, (c) => { c.lineWidth = 5; L(c, -8, -22, 30, -22, 30, 20, -8, 20, -8, -22); L(c, 4, 20, 4, 30, 18, 30, 18, 20); for (let i = -1; i < 2; i++) L(c, -16, i * 11 - 4, -36, i * 13 - 4); }),
  spotRight: I(110, 96, (c) => { c.lineWidth = 5; L(c, -30, -22, 8, -22, 8, 20, -30, 20, -30, -22); for (let i = -1; i < 2; i++) L(c, 16, i * 11 - 14, 34, i * 13 - 18); L(c, -18, 20, -18, 30, -4, 30, -4, 20); }),
  /** print on the turn stalk, unrolled: left = its end, top = its upper side (5490, 7664) */
  stalk: (c, W, H) => {
    const at = (x, y, k, f) => { c.save(); c.translate(x, y); c.scale(k, k); f(); c.restore(); }, wash = () => { c.lineWidth = 7; c.beginPath(); c.moveTo(-34, 12); c.lineTo(-24, -20); c.quadraticCurveTo(0, -30, 24, -20); c.lineTo(34, 12); c.quadraticCurveTo(0, 0, -34, 12); c.stroke(); L(c, 0, 8, 0, 34); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 6, -34); c.quadraticCurveTo(q * 20, -48, q * 30, -34); c.stroke(); } };
    at(76, 150, 0.52, wash); at(222, 262, 0.46, wash);
    [[62, 26], [92, 24], [120, 20], [147, 16], [172, 11]].forEach(([y, w], i) => { c.lineWidth = i ? 5 : 6; if (i === 1) { for (const q of [-9, 0, 9]) c.fillRect(176 + q - 3, y - 4, 6, 8); } else L(c, 176 - w / 2, y, 176 + w / 2, y); }); T(c, '0', 176, 262, 30, 500);
    at(298, 108, 0.44, () => { c.lineWidth = 7; beam(c, 14, 0); }); at(298, 170, 0.50, () => { c.lineWidth = 7; for (const q of [-1, 1]) { P(c, q * 8, -9, q * 24, -9, q * 24, -22, q * 48, 0, q * 24, 22, q * 24, 9, q * 8, 9); c.stroke(); } });
  },
  epb: (c, W, H) => { c.save(); c.translate(W / 2, 32); c.scale(0.62, 0.62); c.lineWidth = 7; arc(c, 0, 0, 24); arc(c, 0, 0, 40, 2.3, 3.98); arc(c, 0, 0, 40, -0.84, 0.84); T(c, 'P', 0, 2, 32, 700); c.restore(); T(c, 'PULL ON', W / 2, H - 20, 27); },
  pedal: (c, W, H) => { c.translate(W / 2, H / 2); c.lineWidth = 5; P(c, 0, -80, 14, -62, -14, -62); c.fill(); P(c, 0, 80, 14, 62, -14, 62); c.fill(); L(c, -30, -14, 4, 6, 30, 6, 30, 16, 0, 16, -34, -4, -30, -14); },
  // steering wheel
  acc: I(100, 100, (c) => { c.lineWidth = 5; c.save(); c.translate(-10, -14); c.scale(0.72, 0.72); car(c); c.restore(); arc(c, 10, 16, 20, 2.5, 6.9); L(c, 10, 16, 22, 4); }),
  setp: text('SET+'), xo: text('X/O'), setm: text('SET−'),
  gap: I(100, 100, (c) => { c.lineWidth = 5; c.save(); c.translate(0, -22); c.scale(0.7, 0.7); car(c); c.restore(); for (let i = 0; i < 3; i++) L(c, -12 - i * 7, 2 + i * 14, 12 + i * 7, 2 + i * 14); }),
  lane: I(100, 100, (c) => { c.lineWidth = 5; c.save(); c.scale(0.62, 0.62); car(c); L(c, -30, 6, -30, 22, 30, 22, 30, 6); c.restore(); for (const s of [-1, 1]) { L(c, s * 24, -26, s * 27, -10); L(c, s * 29, 2, s * 32, 18); L(c, s * 34, 26, s * 35, 34); } }),
  volm: I(110, 80, (c) => { c.lineWidth = 5; spk(c); L(c, 10, 0, 32, 0); }), volp: I(110, 80, (c) => { c.lineWidth = 5; spk(c); L(c, 10, 0, 34, 0); L(c, 22, -12, 22, 12); }),
  voice: I(100, 90, (c) => { c.lineWidth = 5; c.beginPath(); c.arc(-6, -8, 18, 1.0, 4.9); c.lineTo(8, -10); c.lineTo(2, -2); c.stroke(); for (const r of [12, 24]) arc(c, 8, -8, r, -0.8, 0.8); L(c, -22, 12, -22, 34); L(c, 2, 14, 4, 34); }),
  back: (c, W, H) => { c.save(); c.translate(W / 2, H / 2 - 14); c.lineWidth = 6; c.beginPath(); c.moveTo(-20, -8); c.lineTo(10, -8); c.quadraticCurveTo(26, -8, 26, 6); c.quadraticCurveTo(26, 18, 10, 18); c.lineTo(-6, 18); c.stroke(); L(c, -8, -20, -20, -8, -8, 4); c.restore(); T(c, 'BACK', W / 2, H - 18, 24); },
  menu: (c, W, H) => { c.lineWidth = 6; for (let i = 0; i < 4; i++) L(c, W / 2 - 22, 16 + i * 11, W / 2 + 22, 16 + i * 11); T(c, 'MENU', W / 2, H - 18, 24); },
  up: I(60, 50, (c) => { c.lineWidth = 5; P(c, 0, -13, 16, 12, -16, 12); c.stroke(); }), down: I(60, 50, (c) => { c.lineWidth = 5; P(c, 0, 13, 16, -12, -16, -12); c.stroke(); }), ok: text('OK'),
  phone: I(100, 70, (c) => { c.lineWidth = 7; c.beginPath(); c.arc(0, 26, 34, Math.PI * 1.17, Math.PI * 1.83); c.stroke(); for (const s of [-1, 1]) { c.save(); c.translate(s * 29, 11); c.rotate(s * 0.5); c.fillRect(-7, -4, 14, 15); c.restore(); } }),
};

/** SUPER DUTY as Ford draws it: wide square letters with cut corners, made of straight strokes, no font. Letters are 1.4 wide, 1 high (y up), traced from 7874 and 7875 seen square on. */
const SD = (() => {
  const W = 1.40, t = 0.27, v = 0.36, q = 0.17, m = 0.5 - t / 2, n = 0.5 + t / 2;
  return {
    S: [[[W, 1], [q, 1], [0, 1 - q], [0, m + q], [q, m], [W - v, m], [W - v, t], [0.04, t], [0.04, 0], [W - q, 0], [W, q], [W, n - q], [W - q, n], [v, n], [v, 1 - t], [W, 1 - t]]],
    U: [[[0, 1], [v, 1], [v, t], [W - v, t], [W - v, 1], [W, 1], [W, q], [W - q, 0], [q, 0], [0, q]]],
    P: [[[0, 0], [0, 1], [W - q, 1], [W, 1 - q], [W, 0.27 + q], [W - q, 0.27], [v, 0.27], [v, 0]], [[v, 1 - t], [W - v, 1 - t], [W - v, 0.27 + t], [v, 0.27 + t]]],
    E: [[[W, 1], [q, 1], [0, 1 - q], [0, q], [q, 0], [W, 0], [W, t], [v, t], [v, m], [W * 0.94, m], [W * 0.94, n], [v, n], [v, 1 - t], [W, 1 - t]]],
    R: [[[0, 0], [0, 1], [W - q, 1], [W, 1 - q], [W, 0.44], [W - q, 0.29], [W + 0.04, 0], [W - v * 1.1, 0], [W - v * 1.5, 0.27], [v, 0.27], [v, 0]], [[v, 1 - t], [W - v, 1 - t], [W - v, 0.27 + t], [v, 0.27 + t]]],
    D: [[[0, 0], [0, 1], [W - q * 1.7, 1], [W, 1 - q * 1.7], [W, q * 1.7], [W - q * 1.7, 0]], [[v, t], [v, 1 - t], [W - v - 0.06, 1 - t], [W - v, 1 - t - 0.06], [W - v, t + 0.06], [W - v - 0.06, t]]],
    T: [[[0, 1], [W, 1], [W, 1 - t], [(W + v) / 2, 1 - t], [(W + v) / 2, 0], [(W - v) / 2, 0], [(W - v) / 2, 1 - t], [0, 1 - t]]],
    Y: [[[0, 1], [v * 1.15, 1], [W / 2, 0.62], [W - v * 1.15, 1], [W, 1], [(W + v) / 2, 0.36], [(W + v) / 2, 0], [(W - v) / 2, 0], [(W - v) / 2, 0.36]]],
  };
})();
/** the words across a w × h canvas; line > 0 draws the outline only, line = 0 solid letters */
export function superDuty(c, w, h, { line = 4, color = '#a3a7ab' } = {}) {
  const pitch = 1.40 + 0.09, gap = 0.34, len = 9 * pitch - 0.09 + gap, k = Math.min((h - line * 2) / 1, (w - line * 2) / len), y0 = (h + k) / 2; let x = (w - len * k) / 2;
  c.strokeStyle = c.fillStyle = color; c.lineWidth = line; c.lineJoin = 'miter'; c.beginPath();
  for (const ch of 'SUPER DUTY') { if (ch === ' ') { x += gap * k; continue; } for (const L of SD[ch]) { L.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a * k, y0 - b * k)); c.closePath(); } x += pitch * k; }
  if (line) c.stroke(); else c.fill('evenodd');
}
