// Everything above the front seats: headliner with the visors let into it, overhead console, sensor cover on the glass and
// the mirror on its short arm. Points triangulated from 5490, 5491 and 7874 (rays miss each other by 1 to 5 mm); the header's front edge also from 1524
// and 0111. The labels carry what can be read in 5490, 5491 and 1524, bars stand for the lines that cannot.
// The real windshield bulges further forward than ours: what sits against the glass moves back with it (`dx`), so nothing pokes out.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape, cylinderBetween } from '../core/geom.js';
import { slab, shapeFrom, roofY } from './body-cab.js';
import { PM } from './doorpanel.js';
import { DM, label, labelMesh, skin } from './dash-kit.js';
import { ss, lerp, edge, fillet, relief, bead } from './sculpt.js';

/** rounded rectangle for small parts: three steps per corner are enough */
const small = (w, h, r, n = 3) => shapeFrom(fillet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, n));

const ZC = -0.012, OC = [3.1875, 1.8865], TILT = 0.1326;            // console: middle line, middle of its face, how much it falls toward the front
const faceY = (x) => OC[1] - Math.tan(TILT) * (x - OC[0]);
const VIS = { x0: 3.036, x1: 3.214, z0: 0.226, z1: 0.612 };         // visor outline, also its pocket
/** underside of the headliner */
export function headY(x, z) {
  const a = Math.abs(z), R = roofY(Math.min(x, 3.10), z) - 0.030, d = x - 2.72, P = 2.0085 - 0.232 * d + 0.045 * d * d - 0.040 * Math.max(0, a - 0.22) - 0.020 * (1 - ss(0.25, 0.43, a)) * ss(3.22, 3.345, x);
  const y = lerp(R, P, ss(2.60, 2.92, x)), k = ss(0.215, 0.146, Math.abs(z - ZC)) * ss(2.93, 3.055, x) * ss(3.40, 3.33, x);      // it comes down to meet the console
  return lerp(y, Math.min(y, faceY(x) + 0.0075), k);
}
const pocket = (x, z) => 0.0085 * ss(VIS.x0 - 0.014, VIS.x0 - 0.004, x) * ss(VIS.x1 + 0.016, VIS.x1 + 0.006, x) * ss(VIS.z0 - 0.014, VIS.z0 - 0.004, Math.abs(z)) * ss(VIS.z1 + 0.014, VIS.z1 + 0.004, Math.abs(z));
const edgeX = (z) => lerp(3.335, 3.305, ss(0.25, 0.43, Math.abs(z)));   // front edge: the middle reaches further down the glass, with a step on either side (0111, 1524)

/** all small prints of the cab on one picture (one material): visor labels, floor liner lettering, buckle, pictograms. [u0, v0, u1, v1] in 0..1, v down */
export const PRINT = { warn: [0, 0, 0.5, 0.41], belt: [0.51, 0, 0.75, 0.24], super: [0, 0.43, 0.75, 0.53], press: [0.76, 0, 0.88, 0.12], cup: [0.89, 0, 0.945, 0.095], grip: [0.946, 0, 1, 0.047], tex: [0.76, 0.13, 1, 0.37] };
export const cabPrint = () => decalMat('cabPrint', 1024, 1024, (g, W) => {
  const at = (k, f) => { const [a, b, c, d] = PRINT[k].map((v) => v * W); g.save(); g.translate(a, b); g.beginPath(); g.rect(0, 0, c - a, d - b); g.clip(); f(c - a, d - b); g.restore(); };
  const plate = (w, h, r = 14) => { g.fillStyle = '#d6d1c2'; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, r); g.fill(); g.clip(); }, bars = (x, y, w, n, dy, t = 3) => { g.fillStyle = 'rgba(52,50,46,0.80)'; for (let i = 0; i < n; i++) { let q = x; const end = x + w * (0.72 + 0.28 * Math.abs(Math.sin(i * 2.7 + y))); while (q < end) { const l = 7 + 17 * Math.abs(Math.sin(q * 1.3 + i * 5)); g.fillRect(q, y + i * dy, Math.min(l, end - q), t); q += l + 4; } } };
  const tri = (x, y, s) => { g.fillStyle = '#1a1a18'; g.beginPath(); g.moveTo(x, y - s * 0.55); g.lineTo(x + s * 0.6, y + s * 0.45); g.lineTo(x - s * 0.6, y + s * 0.45); g.fill(); g.fillStyle = '#e0ae2c'; g.fillRect(x - 1.5, y - s * 0.22, 3, s * 0.38); g.fillRect(x - 1.5, y + s * 0.24, 3, 3); };
  at('warn', (w, h) => {                                         // airbag warning: header in three languages, a crossed-out child seat, three paragraphs
    plate(w, h); g.fillStyle = '#e0ae2c'; g.fillRect(0, 0, w, 44); g.fillStyle = '#23221f'; g.fillRect(0, 44, w, 2.5); g.font = '900 23px "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('WARNING', 36, 24, 92); g.fillText('AVERTISSEMENT', 172, 24, 142); g.fillText('ADVERTENCIA', 358, 24, 128); for (const x of [20, 156, 342]) tri(x, 23, 20);
    g.strokeStyle = '#7e2320'; g.lineWidth = 7; g.beginPath(); g.ellipse(74, 100, 58, 44, 0, 0, 7); g.stroke(); g.strokeStyle = '#4a4741'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 116); g.lineTo(62, 116); g.lineTo(76, 84); g.lineTo(100, 92); g.moveTo(58, 104); g.arc(66, 96, 9, 0.4, 5); g.moveTo(88, 116); g.lineTo(108, 104); g.stroke(); g.strokeStyle = '#7e2320'; g.lineWidth = 6; g.beginPath(); g.moveTo(34, 70); g.lineTo(114, 130); g.stroke();
    const line = (t, x, y, s, b, m) => { g.fillStyle = '#2b2a27'; g.font = `${b ? '700 ' : ''}${s}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, x, y, m); };
    line('DEATH or SERIOUS INJURY can occur', 150, 64, 17, 1, 330); ['Children 12 and under can be killed by the air bag', 'The BACK SEAT is the SAFEST place for children', 'NEVER put a rear-facing child seat in the front', 'Sit as far back as possible from the air bag', 'ALWAYS use SEAT BELTS and CHILD RESTRAINTS'].forEach((t, i) => line('• ' + t, 150, 83 + i * 15.5, 12.5, 0, 335));
    line('Risque de BLESSURES GRAVES ou MORTELLES', 18, 176, 17, 1, 400); bars(20, 192, 440, 6, 15);
    line('PELIGRO de MUERTE o SERIAS LESIONES', 18, 296, 17, 1, 380); bars(20, 311, 400, 3, 15); ['NUNCA ponga un asiento para bebé (del tipo que mira hacia atrás) adelante', 'Siéntese lo más atrás y alejado posible de la bolsa de aire', 'SIEMPRE USE los CINTURONES DE SEGURIDAD y las SUJECIONES PARA NIÑOS'].forEach((t, i) => line('• ' + t, 18, 362 + i * 16, 12.5, 0, 440));
  });
  at('belt', (w, h) => {                                         // small label: three yellow bands, two drawings (5491, 7874; its words cannot be read)
    plate(w, h, 8); for (const y of [0, 118, 180]) { g.fillStyle = '#e0ae2c'; g.fillRect(0, y, w, 22); tri(24, y + 11, 14); g.fillStyle = 'rgba(35,34,31,0.85)'; g.fillRect(40, y + 7, 150, 8); g.fillStyle = '#23221f'; g.fillRect(0, y + 22, w, 1.5); if (y) g.fillRect(0, y - 1.5, w, 1.5); }
    g.strokeStyle = '#2b2a27'; g.lineWidth = 4; g.beginPath(); g.roundRect(18, 42, 38, 58, 10); g.moveTo(66, 48); g.lineTo(66, 96); g.moveTo(26, 62); g.lineTo(48, 62); g.moveTo(194, 44); g.lineTo(206, 86); g.lineTo(228, 90); g.moveTo(208, 60); g.lineTo(222, 72); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(80, 24); g.lineTo(80, 116); g.moveTo(176, 24); g.lineTo(176, 116); g.stroke();
    bars(88, 38, 78, 6, 12); bars(14, 148, 190, 3, 10); bars(14, 210, 170, 3, 10); g.fillRect(204, 222, 26, 5); g.fillRect(204, 230, 26, 5);
  });
  // lettering of the floor liner as outlines, so it looks the same on every machine (5491): slanted block letters, 21 cm long
  at('super', (w, h) => {
    const G = { S: 'M100 0H18Q0 0 0 18V44Q0 60 18 60H64V74H0V100H82Q100 100 100 82V58Q100 40 82 40H36V26H100Z', U: 'M0 0H34V72H66V0H100V82Q100 100 82 100H18Q0 100 0 82Z', P: 'M0 0H82Q100 0 100 18V52Q100 70 82 70H34V100H0ZM34 26V46H66V26Z', E: 'M0 0H100V26H34V38H88V62H34V74H100V100H0Z', R: 'M0 0H82Q100 0 100 18V46Q100 60 88 64L100 100H64L54 68H34V100H0ZM34 26V44H66V26Z', D: 'M0 0H78Q100 0 100 22V78Q100 100 78 100H0ZM34 26V74H66V26Z', T: 'M0 0H100V28H67V100H33V28H0Z', Y: 'M0 0H36L50 30L64 0H100L67 62V100H33V62Z' };
    const n = 10.6, cw = (w - 30) / n; g.fillStyle = '#7b7e83'; let x = 22; for (const c of 'SUPER DUTY') { if (c === ' ') { x += cw * 0.6; continue; } g.save(); g.transform(cw * 0.86 / 100, 0, -0.16, (h - 34) / 100, x + 0.16 * 100 * 0.6, 17); g.fill(new Path2D(G[c]), 'evenodd'); g.restore(); x += cw; }
  });
  at('press', (w, h) => { g.strokeStyle = 'rgba(120,122,126,0.55)'; g.lineWidth = 2; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 6); g.stroke(); g.fillStyle = 'rgba(120,122,126,0.40)'; for (const [y, l] of [[56, 52], [66, 52], [84, 26]]) for (let q = 0; q < l; q += 7) g.fillRect(w / 2 - l / 2 + q, y, 4.5, 5); });      // raised lettering in the buckle's own black, unreadable in the photos
  at('cup', (w, h) => { g.strokeStyle = 'rgba(140,142,146,0.42)'; g.lineWidth = 3; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 9); g.moveTo(13, 21); g.lineTo(w - 13, 21); for (const y of [44, 72]) for (const x of [w * 0.31, w * 0.69]) { g.moveTo(x + 8, y); g.arc(x, y, 8, 0, 7); } g.stroke(); });      // on the waist between the cups (5488)
  at('grip', (w, h) => { g.strokeStyle = 'rgba(140,142,146,0.42)'; g.lineWidth = 3; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 7); g.roundRect(13, h * 0.55, w - 26, h * 0.22, 4); g.stroke(); });
}, { rough: 0.62 });
/** flat piece of that picture, w × h metres, in its local XY plane */
export function print(k, w, h, n = 1) { const g = new THREE.PlaneGeometry(w, h, n, 1), uv = g.attributes.uv, [a, b, c, d] = PRINT[k]; for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(a, c, uv.getX(i)), 1 - lerp(d, b, uv.getY(i))); const m = new THREE.Mesh(g, cabPrint()); m.name = 'print_' + k; return m; }

/** dots left clear in the glass's black border (0111): seen from further away they melt into an even dark grey */
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2a2a2a'; for (const [x, y] of [[16, 16], [48, 16], [16, 48], [48, 48]]) { g.beginPath(); g.arc(x, y, 6.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function buildOverhead(g, cab, out) {
  const cloth = mat('headliner'), plastic = mat('dashBlack'), black = PM.pocket(), put = (p, o, name, cast = false) => { o.name = name; o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; }, mesh = (p, geo, m, name, cast) => put(p, new THREE.Mesh(geo, m), name, cast);
  cloth.side = THREE.DoubleSide;
  /** inner face of the windshield at height y, z off the middle */
  const glassX = (y, z) => { let a = 0, b = 1; const P = (v) => { const e = cab.wsPoint(1, v)[2]; return cab.wsPoint(0.5 + 0.5 * Math.max(-1, Math.min(1, z / e)), v); }; if (P(1)[1] <= y) return P(1)[0]; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (P(m)[1] < y) a = m; else b = m; } return P(a)[0]; };
  const dx = Math.min(0, glassX(1.8455, 0.17) - 3.462);

  // ---- headliner in one piece, rolled over along the glass
  {
    const xs = []; for (let i = 0; i < 11; i++) xs.push(i / 10 * 0.72); for (let i = 1; i <= 4; i++) xs.push(0.72 + 0.105 * i / 4); for (let i = 1; i <= 27; i++) xs.push(0.825 + 0.175 * i / 27);
    const W = D.roofRailHalfW - 0.002, zh = [0, 0.05, 0.10, 0.134, 0.150, 0.166, 0.182, 0.198, 0.2115, 0.217, 0.2225, 0.255, 0.285, 0.315, 0.345, 0.375, 0.405, 0.44, 0.50, 0.56, 0.6155, 0.621, 0.6265, W], zs = [...zh.slice(1).reverse().map((z) => -z), ...zh];      // close together where the visors' pockets and the console's edge are (it ran out to 0.70 and back again: a black corner stood out of the A-pillar)
    const rows = xs.map((u) => zs.map((z) => { const x = 1.514 + u * (edgeX(z) - 1.514); return [x, headY(x, z) + pocket(x, z), z]; }));
    for (const [a, b] of [[0.0035, 0.0012], [0.0060, 0.0045], [0.0070, 0.0120], [0.0060, 0.0300]]) rows.push(zs.map((z) => { const x = edgeX(z), y = headY(x, z) + b; return [Math.min(x + a, glassX(y, z) - 0.007), y, z]; }));
    mesh(g, skin(rows, [0, -1, 0]), cloth, 'headliner');
    // flat oval pads on either side, the hands-free microphone on the driver's (5491, 7874)
    const oval = (x, z, a, b, m, name) => { const o = slab(new THREE.Shape(new THREE.EllipseCurve(0, 0, a, b).getPoints(20)), 0.006, 0.0018, m, 2), e = 0.02; o.geometry.rotateX(Math.PI / 2); o.position.set(x, headY(x, z) - 0.0022, z); o.rotation.set(Math.atan((headY(x, z + e) - headY(x, z - e)) / (2 * e)), 0, Math.atan((headY(x + e, z) - headY(x - e, z)) / (2 * e))); put(g, o, name); return o; };
    for (const s of [-1, 1]) oval(2.930, s * 0.455, 0.055, 0.029, cloth, 'headlinerPad');
    const mic = oval(2.992, -0.3155, 0.021, 0.0125, plastic, 'microphone'); for (let i = -3; i <= 3; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0012, 0.017 - Math.abs(i) * 0.0022), black); r.position.set(i * 0.0042, -0.0004, 0); put(mic, r, 'microphoneSlot'); }
    const hook = oval(3.0600, -0.2150, 0.019, 0.0115, plastic, 'visorClip'); void hook;
  }

  // ---- console: a long shallow pod, flush in the headliner. Its own frame: x forward along the face, y toward the driver, +n down into the cab
  {
    const c = new THREE.Group(); c.name = 'overheadConsole'; c.position.set(OC[0], OC[1], ZC); const f = new THREE.Vector3(Math.cos(TILT), -Math.sin(TILT), 0), up = new THREE.Vector3(Math.sin(TILT), Math.cos(TILT), 0); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, new THREE.Vector3(0, 0, -1), up)); g.add(c);
    const sq = (x, a, b, w) => ss(a - w, a, x) * ss(b + w, b, x), field = (x, y) => sq(x, -0.074, -0.0235, 0.007) * sq(y, -0.076, 0.082, 0.010), groove = (x, y) => Math.exp(-(((x + 0.0145) / 0.0011) ** 2)) * ss(0.119, 0.115, Math.abs(y)), rec = (x, y) => sq(x, 0.004, 0.022, 0.0012) * sq(y, -0.027, 0.013, 0.0012);
    const n = (x, y) => -0.0045 * field(x, y) - 0.0016 * groove(x, y) - 0.011 * rec(x, y) - 0.004 * ss(0.10, 0.128, Math.abs(y)) ** 2 - 0.0035 * ss(0.120, 0.140, x);
    mesh(c, relief(fillet([[-0.1420, -0.112], [-0.108, -0.130], [0.100, -0.130], [0.1400, -0.098], [0.1400, 0.098], [0.100, 0.130], [-0.108, 0.130], [-0.1420, 0.112]], [0.03, 0.05, 0.05, 0.035, 0.035, 0.05, 0.05, 0.03], 6), [], n, { roll: 0.0065, skirt: -0.035, cell: 0.021, k: 3, step: 0.03, fine: (x, y) => Math.abs(x + 0.0145) < 0.006 || (x > -0.006 && x < 0.034 && y > -0.038 && y < 0.024) || (Math.abs(x + 0.049) < 0.036 && Math.abs(Math.abs(y) - 0.080) < 0.014) }), plastic, 'overheadPod', true);
    const plate = (x, y, w, h, r, d, m, name, z = 0) => { const o = slab(small(w, h, r), d, Math.min(0.0012, d * 0.35), m, 1); o.geometry.rotateY(Math.PI); o.position.set(x, y, -z); put(c, o, name); return o; };   // z: how far it stands out of the face
    { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.098, 4, 10), TM.chrome()); b.position.set(-0.0760, 0.0040, -0.0012); put(c, b, 'binPull'); }
    plate(0.0130, -0.0070, 0.0165, 0.0380, 0.0020, 0.003, black, 'sliderPocket', -0.0090); plate(0.0100, -0.0070, 0.0070, 0.0130, 0.0020, 0.006, plastic, 'slider', -0.0040);
    // chrome-framed panel with the two map lamps and their switches; ahead of it the black bar with the airbag lamp between two slotted grilles
    { const fr = small(0.0522, 0.1852, 0.0036); fr.holes.push(small(0.0490, 0.1820, 0.0026)); const o = slab(fr, 0.005, 0.0008, TM.chrome(), 1); o.geometry.rotateY(Math.PI); o.position.set(0.0632, 0.0025, -0.0014); put(c, o, 'mapLampFrame'); }
    plate(0.0632, 0.0025, 0.0494, 0.1824, 0.0026, 0.004, DM.key(), 'mapLampPanel', 0.0002);
    for (const y of [0.0205, -0.0300]) plate(0.0632, y, 0.0170, 0.0230, 0.0020, 0.004, black, 'mapLampSwitch', 0.0012);
    out.lamps = {}; for (const [k, y] of [['mapL', 0.0584], ['mapR', -0.0681]]) { const o = slab(small(0.0200, 0.0360, 0.0030), 0.004, 0.0008, null, 1); o.geometry.rotateY(Math.PI); o.position.set(0.0632, y, -0.0016); c.add(o); o.name = k; out.lamps[k] = o; }
    plate(0.1085, 0.0025, 0.0250, 0.1000, 0.0040, 0.004, DM.key(), 'overheadBar', 0.0004);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.0270 - (i > 6 ? (i - 6) * 0.004 : 0), 0.0024, 0.0016), black); o.position.set(0.1080 - (i > 6 ? (i - 6) * 0.0015 : 0), 0.0025 + s * (0.0580 + i * 0.0047), 0.0006); put(c, o, 'overheadGrille'); }
    const t = labelMesh(label('airbagLamp', 300, 48, (k, w, h) => { k.fillStyle = '#4b86ff'; k.font = '700 34px "Arial Narrow", Arial'; k.fillText('PASSENGER AIRBAG', w / 2, h / 2 + 2, w - 8); }), 0.0330, 0.0053); t.position.set(0.1085, 0.0230, -0.00095); t.rotation.set(0, Math.PI, 0); t.rotation.order = 'ZYX'; t.rotation.z = Math.PI / 2; put(c, t, 'airbagLamp');
  }

  // ---- sensor cover: a wide soft-edged moulding between header and glass, hollowed behind a grained panel; dotted black border round it (5490, 7874, 0111)
  {
    const W = 0.150, xr = 3.330, xf = 3.442 + dx, soft = (z) => { const t = Math.max(0, (Math.abs(z) - (W - 0.034)) / 0.034); return 1 - Math.sqrt(Math.max(0, 1 - t * t)); };
    const base = (x) => lerp(1.8600, 1.8385, Math.min(1, (x - xr) / (xf - xr))) + 0.0012 * Math.sin(Math.PI * Math.min(1, (x - xr) / (xf - xr)));
    const under = (x, z) => { const b = base(x), top = 1.8455 + (3.462 + dx - x) * 0.60, t = (x - xr) / (xf - xr); return lerp(b, top, soft(z)) + 0.0085 * ss(0.24, 0.40, t) * ss(0.84, 0.60, t) * ss(0.015, 0.045, z) * ss(0.118, 0.085, z); };
    const zs = []; for (let i = 0; i <= 40; i++) { const q = i / 40 * 2 - 1; zs.push(W * Math.sign(q) * (1 - (1 - Math.abs(q)) ** 1.35)); }
    const rows = []; for (let i = 0; i <= 12; i++) { const x = lerp(xr, xf - 0.010, i / 12); rows.push(zs.map((z) => [x, under(x, z), z])); }
    for (const [a, b] of [[0.0, 0.0002], [0.0060, 0.0016], [0.0105, 0.0050], [0.0125, 0.0100]]) rows.push(zs.map((z) => { const y = Math.min(under(xf, z) + b, 1.852 + (3.462 + dx - xf) * 0.6), x = Math.min(xf - 0.004 + a, glassX(y, z) - 0.0035); return [x, y, z]; }));
    mesh(g, skin(rows, [0, -1, 0]), plastic, 'sensorCover', true);
    const at = (x, z, d) => [x, under(x, z) - d, z], lay = (P, m, name, d) => { const r = []; for (let i = 0; i <= 6; i++) r.push(Array.from({ length: 5 }, (_, j) => { const a = i / 6, b = j / 4, x = lerp(lerp(P[0][0], P[1][0], a), lerp(P[3][0], P[2][0], a), b), z = lerp(lerp(P[0][1], P[1][1], a), lerp(P[3][1], P[2][1], a), b); return at(x + dx, z, d); })); return mesh(g, skin(r, [0, -1, 0]), m, name); };
    lay([[3.4000, -0.049], [3.4000, 0.060], [3.4280, 0.052], [3.4280, -0.012]], DM.dull(), 'sensorPanel', 0.0008);
    for (let i = 0; i < 9; i++) { const a = at(3.396 + dx + i * 0.0012, -0.0660 - i * 0.0052, 0.0002), b = at(3.420 + dx + i * 0.0010 - Math.abs(i - 4) * 0.0014, -0.0660 - i * 0.0052, 0.0002); put(g, cylinderBetween(a, b, 0.0013, black, { radialSegments: 5 }), 'sensorSlot'); }
    // black border on the glass behind it, the dotted strips at its sides
    const onGlass = (y, z, d) => [glassX(y, z) - d, y - d * 0.6, z], y0 = 1.8425, y1 = 1.8860;
    mesh(g, skin([0, 0.5, 1].map((a) => [-1, -0.5, 0, 0.5, 1].map((q) => onGlass(lerp(y0, y1, a), q * (W - 0.004), 0.0022))), [-1, 0, 0]), black, 'sensorBorder');
    const dots = PM.thread().clone(); dots.name = 'glassDots'; dots.color.set(0x050506); dots.alphaMap = dotTex(); dots.side = THREE.FrontSide;
    for (const s of [-1, 1]) { const r = [], u = []; for (let i = 0; i <= 8; i++) { const a = i / 8, y = lerp(y0 - 0.001, y1, a), z0 = W - 0.008, z1 = lerp(0.178, 0.207, a) - 0.014 * (1 - Math.min(1, a * 5)) ** 2; r.push([0, 0.5, 1].map((b) => onGlass(y, s * lerp(z0, z1, b), 0.0014))); u.push([0, 0.5, 1].map((b) => [lerp(z0, z1, b) / 0.0038, a * 0.052 / 0.0038])); } const o = mesh(g, skin(r, [-1, 0, 0]), dots, 'sensorDots'), uv = o.geometry.attributes.uv; u.flat().forEach(([a, b], i) => uv.setXY(i, a, b)); o.castShadow = false; }
  }

  // ---- mirror on its arm: black bezel, satin housing tapering to the back
  {
    const y = 1.7920, x = Math.min(3.443, glassX(1.8300, 0.13) - 0.040), r = new THREE.Group(); r.name = 'rearViewMirror'; r.position.set(x, y, -0.0230); r.rotation.y = -0.173; g.add(r);   // turned 10° to the driver (7874, 5490)
    const ring = (w, h, R, k) => roundedRectShape(w, h, R).getPoints(k).map((p) => [p.x, p.y]), P = [[0.0, 0.244, 0.060, 0.013], [-0.0016, 0.250, 0.066, 0.015], [0.0030, 0.256, 0.0720, 0.017]];
    const sweep = (L, m, name) => { const rows = L.map(([d, w, h, R]) => { const q = ring(w, h, R, 6); q.push(q[0]); return q.map(([a, b]) => [d, b, a]); }); return mesh(r, skin(rows, (p) => [-0.2, p[1], p[2]]), m, name, true); };
    sweep(P, PM.piano(), 'mirrorBezel'); sweep([P[2], [0.0062, 0.2575, 0.0735, 0.0175], [0.0170, 0.2560, 0.0720, 0.0175], [0.0290, 0.2440, 0.0620, 0.020], [0.0350, 0.2200, 0.0440, 0.018], [0.0365, 0.12, 0.012, 0.005]], TM.decalGrey(), 'mirrorHousing');
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.2425, 0.0585), new THREE.MeshStandardMaterial({ name: 'mirror', color: 0xcfd6dc, metalness: 1, roughness: 0.02 })); gl.material.userData.unique = true; gl.name = 'rearViewGlass'; gl.userData.noMerge = true; gl.rotation.y = -Math.PI / 2; gl.position.set(0.0004, 0, 0); r.add(gl);
    const a = [x + 0.030, 1.8115, -0.0120], b = [glassX(1.8420, 0.002) - 0.004, 1.8420, 0.0020]; put(g, cylinderBetween(a, b, 0.0062, plastic, { radialSegments: 12 }), 'mirrorArm'); const foot = slab(small(0.026, 0.034, 0.008), 0.010, 0.0025, plastic, 1); foot.position.set(...b); foot.lookAt(b[0] - 0.52, b[1] - 0.85, b[2]); put(g, foot, 'mirrorFoot');
    put(g, new THREE.Mesh(bead([[x + 0.022, 1.8215, -0.026], [x + 0.026, 1.8380, -0.028], [x + 0.020, 1.8560, -0.030], [x + 0.005, 1.8640, -0.031]], 0.0022, { seg: 6, per: 3 }), black), 'mirrorCable');
  }

  // ---- visors: thin padded boards lying in their pockets, hinged along the front; clips at the inner front corners
  out.visors = [];
  for (const s of [-1, 1]) {
    const xm = (VIS.x0 + VIS.x1) / 2, zm = s * (VIS.z0 + VIS.z1) / 2, y = (x) => headY(x, zm) + 0.0005, a = Math.atan((y(VIS.x1) - y(VIS.x0)) / (VIS.x1 - VIS.x0)), w = VIS.x1 - VIS.x0, h = VIS.z1 - VIS.z0;
    const v = new THREE.Group(); v.position.set(VIS.x1, y(VIS.x1), zm); g.add(v); const t = new THREE.Group(); t.rotation.z = a; v.add(t);
    const lean = (headY(xm, s * VIS.z1) - headY(xm, s * VIS.z0)) / h * s; t.rotation.x = -Math.atan(lean);
    const b = slab(shapeFrom(fillet([[-w, -h / 2], [0, -h / 2], [0, h / 2], [-w, h / 2]], [0.022, 0.016, 0.016, 0.022], 6)), 0.0125, 0.0045, cloth, 3); b.geometry.rotateX(Math.PI / 2); b.position.y = -0.0015; put(t, b, 'visorBoard', true);
    const lab = (k, x, z, W, H) => { const p = print(k, W, H); p.rotation.set(Math.PI / 2, 0, Math.PI / 2); p.position.set(x - VIS.x1, -0.0017, z - zm); t.add(p); };   // header toward the rear, as the folded-up visor shows it (5490, 5491, 7874)
    lab('warn', 3.1150, s * (s < 0 ? 0.4700 : 0.3800), 0.168, 0.138); if (s < 0) lab('belt', 3.1420, -0.3000, 0.075, 0.075);
    const c = slab(small(0.034, 0.014, 0.006), 0.011, 0.003, plastic, 2); c.geometry.rotateX(Math.PI / 2); c.position.set(3.2190, headY(3.219, 0.216) - 0.0065, s * 0.2160); put(g, c, 'visorClip');
    out.visors.push(v);
  }
}
