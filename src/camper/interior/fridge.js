// The fridge: a Dometic Americana II DM2672R (product number on its back, 3129), black glass, freezer over fridge, both doors hinged on the entry side. Outside and fridge part after 6518, 3108
// and 5576, all measured there; the inside of the freezer and the box with the buttons after the maker's pictures and manual (81829), because no photo shows them. Doors open one by one.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { createLight } from '../../core/lights.js';
import { addFront } from '../../core/clash.js';
import { playSfx } from '../../core/audio.js';
import { has12V, has120V, hasPropane, setLoad, setPropaneDraw } from '../../core/systems.js';
import { darkGlass } from '../../core/mirrors.js';
import { stockFridge, stockDoor } from './fridge-food.js';
import { K, lmat, makeRun, meshBox, boxGeo, mergeAt, slab, plate } from './kit.js';
import { ZONES } from '../../layout.js';
import { KITCHEN } from './kitchen/cabinets.js';

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** corner points of a rounded rectangle, counter-clockwise seen from the front */
const ringOf = (x0, x1, y0, y1, r, n) => [[x1 - r, y0 + r, -1], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2]].flatMap(([x, y, q]) => Array.from({ length: n + 1 }, (_, i) => { const a = (q + i / n) * Math.PI / 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }));
/** A white moulded tub seen from its opening: rounded rim (steps of [how far in, z]), walls with a little draft, a rounded turn into the back. */
function tub(x0, x1, y0, y1, deep, rim, r) {
  const e = rim.at(-1)[0], steps = [...rim, [e + 0.0030, -deep + 0.0140], [e + 0.0050, -deep + 0.0055], [e + 0.0095, -deep + 0.0014], [e + 0.0160, -deep]], pos = [], idx = [], n = 6;
  for (const [d, z] of steps) for (const [x, y] of ringOf(x0 + d, x1 - d, y0 + d, y1 - d, Math.max(0.008, r - d * 0.3), n)) pos.push(x, y, z);
  const N = 4 * (n + 1); for (let s = 0; s + 1 < steps.length; s++) for (let i = 0; i < N; i++) { const a = s * N + i, b = s * N + (i + 1) % N; idx.push(a, b, b + N, a, b + N, a + N); }
  const c = pos.length / 3, L = (steps.length - 1) * N; pos.push((x0 + x1) / 2, (y0 + y1) / 2, -deep); for (let i = 0; i < N; i++) idx.push(L + i, L + (i + 1) % N, c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The four corners a rounded opening leaves of its rectangle, flat, facing the viewer. */
function cornerFill(x0, x1, y0, y1, r, z = -0.0006, n = 6) {
  const pos = [], ring = ringOf(x0, x1, y0, y1, r, n); [[x1, y0], [x1, y1], [x0, y1], [x0, y0]].forEach(([x, y], q) => { for (let i = 0; i < n; i++) { const a = ring[q * (n + 1) + i], b = ring[q * (n + 1) + i + 1]; pos.push(x, y, z, b[0], b[1], z, a[0], a[1], z); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** A door bin: floor and one wall that runs round its front with round corners, a rolled lip on top. Its back is open to the door; origin: middle of its back edge, on the floor. */
function doorBin(w, d, h, r = 0.0260, t = 0.0026) {
  const plan = (o) => { const a = w / 2 - o, f = d - o, q = Math.max(0.004, r - o), p = [[-a, 0]]; for (let i = 0; i <= 8; i++) { const u = i / 8 * Math.PI / 2; p.push([-a + q - q * Math.cos(u), -(f - q) - q * Math.sin(u)]); } for (let i = 0; i <= 8; i++) { const u = i / 8 * Math.PI / 2; p.push([a - q + q * Math.sin(u), -(f - q) - q * Math.cos(u)]); } p.push([a, 0]); return p; };
  const sec = [[0.0040, 0], [0.0030, 0.0015], [0.0006, h - 0.0110], [-0.0022, h - 0.0090], [-0.0030, h - 0.0045], [-0.0016, h - 0.0008], [0.0008, h], [t + 0.0006, h - 0.0010], [t + 0.0030, 0.0030]], rows = sec.map(([o, y]) => plan(o).map(([x, z]) => [x, y, z])), pos = rows.flat(2), idx = [], N = rows[0].length;      // outside up, over the lip, inside down (narrower toward the floor)
  for (let s = 0; s + 1 < rows.length; s++) for (let i = 0; i + 1 < N; i++) { const a = s * N + i; idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  for (const [s, up] of [[rows.length - 1, 1], [0, 0]]) { const o = pos.length / 3, q = rows[s]; for (const [x, y, z] of q) pos.push(x, y, z); for (let i = 1; i + 1 < N; i++) idx.push(o, ...(up ? [o + i + 1, o + i] : [o + i, o + i + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildFridge(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const run = makeRun(root, '-z', K.KF);
  const [wx0, wx1] = KITCHEN.fridgeX;
  const x0 = -wx1 + 0.008, x1 = -wx0 - 0.008;    // local x
  const yb = K.CT - 0.480, yt = K.CT + 0.939;     // tall 2-door, nearly to the ceiling (3108), its foot well above the floor (6518)
  const D = 0.56;
  const split = 2.755;                               // the gap between the doors: 6518, 5576 and the maker's picture agree within 5 mm
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const black = new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.12, specularIntensity: 0.9, clearcoat: 0 });                 // black glass
  const steel = new THREE.MeshStandardMaterial({ color: 0x33363b, metalness: 0.75, roughness: 0.38 });                                   // slim dark door frames (3108)
  const satin = new THREE.MeshPhysicalMaterial({ color: 0x141415, roughness: 0.48, specularIntensity: 0.7 });                             // the surround they sit in (6518)
  const RIM = { l: 0.016, r: 0.018, t: 0.038, b: 0.058 };                                                                                 // what shows round the doors: slim at the sides, a deep rail at the foot, on top the header and a dark gap (5576, 3108, 6518)
  const frameM = lmat('black');
  const liner = lmat('linerWhite');

  // ---- cabinet body: frame + liner cavities (hollow, open to front)
  const T = 0.02;
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yt - T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yb + T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, 0.028, D - 0.002, frameM, [cx, split, -D / 2 + 0.001]));
  for (const sx of [x0 + T / 2, x1 - T / 2]) run.add(meshBox(T, yt - yb, D, frameM, [sx, (yt + yb) / 2, -D / 2]));
  // The two white tubs with their rims, as measured in 6518 (the fridge) and in the maker's pictures of this very model, a Dometic DM2672 (the freezer; 3129 shows its number): local x, y, how deep
  const TUB = { x: [0.474, 0.972], fridge: [1.935, 2.711], freezer: [2.794, 3.170], deepF: 0.375, deepZ: 0.365 }, RF = 0.0110, RZ = 0.0180, [tx0, tx1] = TUB.x, [fA, fZ] = TUB.fridge, [zA, zZ] = TUB.freezer;
  const inF = new THREE.Group(), inZ = new THREE.Group(); for (const [g, n] of [[inF, 'fridgeInside'], [inZ, 'freezerInside']]) { g.name = n; g.userData.mergeKids = g.userData.bakeShow = true; g.visible = false; run.add(g); }      // drawn only while their door is open
  const wall = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.receiveShadow = true; return m; };
  inF.add(wall(tub(tx0, tx1, fA, fZ, TUB.deepF, [[0, -0.0010], [0.002, -0.0002], [0.007, -0.0005], [0.010, -0.0036], [0.0115, -0.0200]], RF), liner, 'fridgeLiner'));
  inZ.add(wall(tub(tx0, tx1, zA, zZ, TUB.deepZ, [[0, -0.0010], [0.002, -0.0002], [0.006, -0.0012], [0.014, -0.0070], [0.019, -0.0160], [0.0205, -0.0280]], RZ), liner, 'freezerLiner'));
  // the dark front the tubs sit in, with its two small screws at the left of the bar between the doors (6518)
  { const f = 0.0040, z = -0.0025, xa = x0 + 0.012, xb = x1 - 0.012, B = (a, b, c, d) => [boxGeo(b - a, d - c, f, { tile: 1 }), [(a + b) / 2, (c + d) / 2, z]], q = wall(mergeAt([B(xa, tx0, yb + 0.012, yt - 0.012), B(tx1, xb, yb + 0.012, yt - 0.012), B(tx0, tx1, yb + 0.012, fA), B(tx0, tx1, fZ, zA), B(tx0, tx1, zZ, yt - 0.012), [cornerFill(tx0, tx1, fA, fZ, RF), [0, 0, 0]], [cornerFill(tx0, tx1, zA, zZ, RZ), [0, 0, 0]]]), satin, 'fridgeFront'); run.add(q);
    const sc = lathe([[0, 0.0019], [0.0022, 0.0018], [0.0036, 0.0010], [0.0040, 0]].reverse(), 14).rotateX(Math.PI / 2); run.add(wall(mergeAt([[0.4585, 2.7360], [0.4810, 2.7360]].map(([x, y]) => [sc, [x, y, -0.0006]])), frameM, 'fridgeFrontScrews')); }
  // black surround around both doors
  for (const [a, b, c, d] of [[x0, x1, yb, yb + RIM.b], [x0, x0 + RIM.l, yb + RIM.b, yt - RIM.t], [x1 - RIM.r, x1, yb + RIM.b, yt - RIM.t]]) run.add(meshBox(b - a, d - c, 0.026, satin, [(a + b) / 2, (c + d) / 2, 0.0115], { r: 0.002 }));
  // header: a strip of dark brushed metal as proud as the doors, the maker's name in its middle; under it 9 mm of shadow before the freezer door begins (5576, 3108)
  run.add(meshBox(w, RIM.t - 0.003, 0.006, frameM, [cx, yt - RIM.t / 2, 0.0025], { cast: false }), meshBox(w, 0.029, 0.041, steel, [cx, yt - 0.0145, 0.0205], { r: 0.0015 }));
  { const c = document.createElement('canvas'); c.width = 400; c.height = 72; const q = c.getContext('2d'); q.fillStyle = q.strokeStyle = '#b9bcbf'; q.font = '700 50px Arial, Helvetica, sans-serif'; q.textBaseline = 'middle'; q.fillText('DOMETIC', 78, 38, 310); q.lineWidth = 9; q.beginPath(); q.moveTo(52, 14); q.lineTo(22, 36); q.lineTo(52, 58); q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0440, 0.0079), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.set(cx, yt - 0.0145, 0.0412); m.userData.noPick = true; m.name = 'fridgeName'; run.add(m); }
  { const sc = new THREE.CylinderGeometry(0.0034, 0.0036, 0.0016, 14).rotateX(Math.PI / 2); run.add(new THREE.Mesh(mergeAt([[x0 + 0.014, 0.040], [x0 + 0.030, 0.028], [x1 - 0.014, 0.040], [x1 - 0.030, 0.028]].map(([x, y]) => [sc, [x, yb + y, 0.0250]])), mat('stainlessDark'))); }      // two small screws at either end of the foot rail (6518)
  // ---- inside the fridge, everything where 6518 shows it
  const SH = [2.1006, 2.3241, 2.5156], ZF = -0.128, ZB = -TUB.deepF + 0.012, wt = lmat('whitePlastic'), grey = new THREE.MeshStandardMaterial({ name: 'fridgeGrey', color: 0xb9b8b1, roughness: 0.5 });
  { const fin = new THREE.MeshStandardMaterial({ color: 0x6d6f70, metalness: 0.25, roughness: 0.42 }), parts = [], n = 25, a = tx0 + 0.026, b = tx1 - 0.026;      // the cooling fins
    for (let i = 0; i < n; i++) parts.push([boxGeo(0.0012, 0.150, 0.054, { tile: 1 }), [a + (b - a) * i / (n - 1), 2.629, -0.343]]); parts.push([boxGeo(b - a + 0.004, 0.154, 0.004, { tile: 1 }), [(a + b) / 2, 2.629, -0.370]]); inF.add(wall(mergeAt(parts), fin, 'fridgeFins')); }
  const rail = (len, r) => new THREE.CylinderGeometry(r, r, len, 10).rotateZ(Math.PI / 2), wire = (len) => new THREE.CylinderGeometry(0.0012, 0.0012, len, 6).rotateX(Math.PI / 2), clip = lathe([[0, 0.0040], [0.0065, 0.0040], [0.0105, 0.0026], [0.0120, 0]].reverse(), 18);
  /** wire shelf: a rail in front and one at the back, wires over them that end in small knobs under the front rail, round clips in the walls (6518, maker's pictures) */
  const shelf = (y, za, zb, xa, xb, n, sheet) => { const p = [[rail(xb - xa, 0.0024), [(xa + xb) / 2, y - 0.0026, za]], [rail(xb - xa, 0.0020), [(xa + xb) / 2, y - 0.0026, zb]], [rail(xb - xa, 0.0020), [(xa + xb) / 2, y - 0.0026, (za + zb) / 2]]], L = za - zb;
    for (let i = 0; i < n; i++) { const x = xa + 0.012 + (xb - xa - 0.024) * i / (n - 1); p.push([wire(L + 0.003), [x, y, (za + zb) / 2]], [new THREE.CylinderGeometry(0.0012, 0.0012, 0.0075, 6), [x, y - 0.0036, za + 0.0022]]); }
    for (const s of [-1, 1]) p.push([clip.clone().rotateZ(s * Math.PI / 2), [s < 0 ? xa - 0.0004 : xb + 0.0004, y - 0.0026, za]]);
    if (sheet) p.push([boxGeo(xb - xa - 0.004, 0.0034, L + 0.004, { r: 0.0012, tile: 1 }), [(xa + xb) / 2, y + 0.0030, (za + zb) / 2 - 0.002]], [boxGeo(xb - xa - 0.004, 0.0085, 0.0040, { r: 0.0015, tile: 1 }), [(xa + xb) / 2, y + 0.0055, za - 0.001]]);      // over the drawers lies a closed white sheet with a small rim
    const m = wall(mergeAt(p), wt, 'fridgeShelf'); m.castShadow = true; return m; };
  const wx = [tx0 + 0.0120, tx1 - 0.0120]; SH.forEach((y, i) => inF.add(shelf(y, i ? ZF : -0.176, ZB, ...wx, 25, i === 0)));
  // the white tray that catches what drips from the fins, the clip of the thermometer on them
  inF.add(wall(mergeAt([[boxGeo(wx[1] - wx[0], 0.0125, 0.0040, { r: 0.0015, tile: 1 }), [(wx[0] + wx[1]) / 2, 2.4440, -0.280]], [boxGeo(wx[1] - wx[0], 0.0030, 0.086, { tile: 1 }), [(wx[0] + wx[1]) / 2, 2.4385, -0.322]], [boxGeo(0.0110, 0.0520, 0.0120, { r: 0.0020, tile: 1 }), [0.9274, 2.6080, -0.3150]]]), wt, 'fridgeDripTray'));
  // floor: a flat trough in front, one low step up to the drawers
  inF.add(wall(boxGeo(tx1 - tx0 - 0.026, 0.0120, 0.2700, { r: 0.0040, tile: 1 }), liner, 'fridgeFloorStep')); inF.children.at(-1).position.set((tx0 + tx1) / 2, 1.9465, -0.2270);
  { const m = new THREE.MeshStandardMaterial({ color: 0xf0f1f0, roughness: 0.35 }), top = 2.0835, h = 0.1290, mid = 0.7340;      // two drawers with a deep lip
    for (const [a, b] of [[tx0 + 0.013, mid - 0.0015], [mid + 0.0015, tx1 - 0.013]]) { const w = b - a, c = (a + b) / 2, y = top - h / 2, q = wall(mergeAt([[boxGeo(w - 0.012, h, 0.0040, { r: 0.0015, tile: 1 }), [c, y, -0.1810]], [boxGeo(w, 0.0320, 0.0140, { r: 0.0045, tile: 1 }), [c, top - 0.0160, -0.1750]], [boxGeo(w - 0.012, 0.0035, 0.1700, { tile: 1 }), [c, top - h + 0.0020, -0.2660]], ...[-1, 1].map((s) => [boxGeo(0.0035, h - 0.006, 0.1700, { tile: 1 }), [c + s * (w / 2 - 0.0080), y, -0.2660]])]), m, 'fridgeCrisper'); q.castShadow = true; inF.add(q); } }
  // small sockets for the shelves' clips, in front and at the back of both side walls
  { const ring = lathe([[0.0046, 0.0002], [0.0058, 0.0009], [0.0072, 0.0009], [0.0080, 0]].reverse(), 18), pit = new THREE.CircleGeometry(0.0050, 16), at = (g, ys, zs, e) => { const R = [], P = []; for (const s of [-1, 1]) for (const y of ys) for (const z of zs) { const x = s < 0 ? tx0 + e : tx1 - e; R.push([ring.clone().rotateZ(s * Math.PI / 2), [x, y, z]]); P.push([pit.clone().rotateY(-s * Math.PI / 2), [x - s * 0.0003, y, z]]); } g.add(wall(mergeAt(R), liner, 'shelfSockets'), wall(mergeAt(P), grey, 'shelfSocketPits')); };
    at(inF, [2.5688, 2.2727, 2.2185, 2.1662], [-0.128, -0.330], 0.0122); at(inZ, [3.1000, 3.0400, 2.9180, 2.8580], [-0.115, -0.318], 0.0216); }
  // the maker's label on the right wall, standing on end (6518); no number of this very fridge on it
  { const c = document.createElement('canvas'); c.width = 928; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#eeede8'; g.fillRect(0, 0, 928, 256); g.fillStyle = '#222'; g.textBaseline = 'middle'; g.font = 'bold 40px Arial'; g.fillText('DOMETIC', 26, 206); g.font = '20px Arial'; for (const [t, x, y] of [['RV REFRIGERATOR  ·  RÉFRIGÉRATEUR', 230, 40], ['MODEL  DM2672R', 230, 72], ['AMMONIA  R717     VOLTS AC 120  60 Hz', 230, 104], ['GAS PRESSURE 11" W.C.   LP GAS', 230, 134], ['VOLTS DC 12   FOR CONNECTION TO CLASS 2 SUPPLY', 230, 164]]) g.fillText(t, x, y);
    for (let i = 0, x = 250; x < 860; i++) { const d = 2 + (i * 7919) % 5; g.fillRect(x, 188, d, 42); x += d + 2 + (i * 104729) % 4; } g.lineWidth = 3; g.strokeStyle = '#222'; g.beginPath(); g.arc(872, 62, 26, 0, 7); g.stroke(); g.font = 'bold 22px Arial'; g.fillText('SP', 858, 63);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = wall(new THREE.PlaneGeometry(0.1815, 0.0500), new THREE.MeshStandardMaterial({ name: 'fridgeLabel', map: t, roughness: 0.45 }), 'fridgeLabel'); m.userData.noPick = true; m.rotation.set(0, -Math.PI / 2, 0); m.rotateZ(Math.PI / 2 - 0.02); m.position.set(tx1 - 0.0122, 2.3905, -0.0740); inF.add(m); }
  const food = stockFridge({ x0: tx0 + 0.010, x1: tx1 - 0.010, shelves: SH, z: -0.272 }); inF.add(food);

  // ---- inside the freezer (maker's pictures; no photo of this one shows it open): a wire shelf halfway up, eight screws with washers in the back wall, five and three
  inZ.add(shelf(2.9790, -0.115, -TUB.deepZ + 0.012, tx0 + 0.0216, tx1 - 0.0216, 24, false));
  { const washer = lathe([[0, 0.0012], [0.0092, 0.0012], [0.0098, 0.0012], [0.0106, 0.0008], [0.0108, 0.0004], [0.0108, 0]].reverse(), 28).rotateX(Math.PI / 2), head = lathe([[0.0007, 0.0014], [0.0010, 0.0026], [0.0024, 0.0025], [0.0040, 0.0016], [0.0045, 0]].reverse(), 20).rotateX(Math.PI / 2), z = -TUB.deepZ + 0.0002, cx = (tx0 + tx1) / 2, p = [];
    for (const [y, k] of [[2.9880, 2], [2.9110, 1]]) for (let i = -k; i <= k; i++) p.push([washer, [cx + i * 0.0760, y, z]], [head, [cx + i * 0.0760, y, z + 0.0013]]); inZ.add(wall(mergeAt(p), mat('satinNickel'), 'freezerScrews')); }
  // the instructions printed on the front of its floor
  { const c = document.createElement('canvas'); c.width = 1536; c.height = 144; const g = c.getContext('2d'); g.fillStyle = '#e9e8e2'; g.fillRect(0, 0, 1536, 144); g.fillStyle = g.strokeStyle = '#55565a'; g.textBaseline = 'middle'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(24, 10, 330, 26, 9); g.stroke(); for (const x of [60, 120]) { g.beginPath(); g.roundRect(x, 17, 24, 12, 6); g.stroke(); } g.font = '700 15px Arial'; g.fillText('START UP INSTRUCTIONS', 86, 50); g.font = '14px Arial';
    [['1. Press the main power ON/OFF button (1) to the down position. The control', 24, 70], ['system selects between AC and GAS by itself.', 40, 88], ['2. AUTO operation: press the AUTO/GAS button (2) to the down position,', 24, 108], ['the AUTO lamp comes on.', 40, 126], ['3. GAS operation: press the AUTO/GAS button (2) to the up position, the AUTO lamp', 640, 34], ['goes off. The refrigerator runs on gas at its preset temperature.', 656, 52], ['4. To shut the refrigerator off in any mode, press the main power ON/OFF button (1)', 640, 76], ['to the up position.', 656, 94]].forEach(([t, x, y]) => g.fillText(t, x, y));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = wall(new THREE.PlaneGeometry(0.3400, 0.0319), new THREE.MeshStandardMaterial({ name: 'freezerNote', map: t, roughness: 0.4 }), 'freezerNote'); m.userData.noPick = true; m.rotation.x = -Math.PI / 2; m.position.set(tx0 + 0.210, zA + 0.0209, -0.0500); inZ.add(m); }

  // ---- doors (hinge on viewer's right = local +x, rear side)
  const DW = w - RIM.l - RIM.r - 0.004, HX = x1 - RIM.r - 0.002;
  const lightHinge = [-HX, K.KF - 0.004, DW];      // where the open door's inside begins, for the light inside
  const mkDoor = (ya, yz, id, label, withBins) => {
    const w = DW, pivot = new THREE.Group(); pivot.userData.mergeKids = pivot.userData.bakeOpen = true; pivot.position.set(HX, (ya + yz) / 2, 0.004); run.add(pivot);   // door rides 4 mm off the frame on its gasket
    const dh = yz - ya;
    // the freezer's door is hollow along its top: the box with the buttons fits in there, behind black ribs (maker's pictures)
    const ym = (ya + yz) / 2, hole = withBins ? 0 : 0.0480, panel = new THREE.Mesh(hole ? mergeAt([[boxGeo(w, dh, 0.0160, { r: 0.006, tile: 1 }), [0, 0, 0.0120]], [boxGeo(w, dh - hole, 0.0300, { r: 0.003, tile: 1 }), [0, -hole / 2, -0.0050]], [boxGeo(w, 0.0036, 0.0300, { tile: 1 }), [0, dh / 2 - 0.0018, -0.0050]], ...[-1, 1].map((s) => [boxGeo(0.0036, hole, 0.0300, { tile: 1 }), [s * (w / 2 - 0.0018), dh / 2 - hole / 2, -0.0050]])]) : boxGeo(w, dh, 0.04, { r: 0.006, tile: 1 }), black);
    panel.position.set(-w / 2, 0, 0.02); panel.castShadow = true; pivot.add(panel);
    const back = new THREE.Group(); back.name = 'fridgeDoorBack'; back.userData.mergeKids = true; back.visible = false; pivot.add(back);      // drawn only while the door is open
    if (hole) back.add(wall(mergeAt([[boxGeo(w - 0.008, 0.0018, 0.0130, { tile: 1 }), [-w / 2, dh / 2 - hole * 0.52, 0.0185]], ...Array.from({ length: 17 }, (_, i) => [boxGeo(0.0018, hole - 0.004, 0.0130, { tile: 1 }), [-0.018 - (w - 0.036) * i / 16, dh / 2 - hole / 2, 0.0185]])]), frameM, 'freezerDoorRibs'));
    for (const [fx, fy, fw, fh] of [[-w / 2, dh / 2 - 0.006, w, 0.012], [-w / 2, -dh / 2 + 0.006, w, 0.012], [-0.005, 0, 0.010, dh - 0.024], [-w + 0.005, 0, 0.010, dh - 0.024]]) pivot.add(meshBox(fw, fh, 0.012, steel, [fx, fy, 0.0415], { cast: false, r: 0.0018 }));
    // gasket, and inside it the white moulded inner door that reaches into the tub: a flat plate, on it a raised field between two upright ribs
    const [ta, tz] = withBins ? [fA, fZ] : [zA, zZ], e = withBins ? 0.0165 : 0.0255, X = (x) => x - HX, ga = -dh / 2 + 0.010, gz = Math.min(dh / 2 - 0.010, tz + 0.014 - ym);
    pivot.add(Object.assign(meshBox(w - 0.02, gz - ga, 0.004, new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.8 }), [-w / 2, (ga + gz) / 2, -0.002], { cast: false }), { name: 'fridgeGasket' }));
    const xa = X(tx0 + e), xb = X(tx1 - e), y0 = ta + e - ym, y1 = tz - e - ym, RIB = 0.0240, FACE = -0.0240;
    back.add(wall(mergeAt([[boxGeo(tx1 - tx0 - 0.010, tz - ta - 0.010, 0.0024, { r: 0.0010, tile: 1 }), [X((tx0 + tx1) / 2), (ta + tz) / 2 - ym, -0.0050]], [boxGeo(xb - xa, y1 - y0, 0.0200, { r: 0.0060, tile: 1 }), [(xa + xb) / 2, (y0 + y1) / 2, FACE + 0.0100]],
      ...[xa + RIB / 2, xb - RIB / 2].map((x) => [boxGeo(RIB, y1 - y0, 0.0360, { r: 0.0065, tile: 1 }), [x, (y0 + y1) / 2, FACE + 0.0020]]),
      ...(withBins ? [2.6400, 2.4420, 2.2900] : [3.0900]).map((y) => [boxGeo(0.0110, 0.0420, 0.0100, { r: 0.0020, tile: 1 }), [xb - RIB - 0.0060, y - ym, FACE - 0.0040]])]), liner, 'fridgeInnerDoor'));
    // handle: a flat angular black loop, 4.6 x 15 cm (user), with a finger slot. Its outer edge lies on the door's free edge, the inner one stands
    // 2.5 cm off the glass; low on the freezer door, high on the fridge door, so the two sit close together (5576, 3076, 6518)
    const gh = 0.152, gw = 0.046, gy = withBins ? dh / 2 - gh / 2 - 0.026 : -dh / 2 + gh / 2 + 0.026, tilt = 0.50;
    const rr = (o, x0, y0, x1, y1, rl, rq) => { o.moveTo(x0 + rl, y0); o.lineTo(x1 - rq, y0); o.quadraticCurveTo(x1, y0, x1, y0 + rq); o.lineTo(x1, y1 - rq); o.quadraticCurveTo(x1, y1, x1 - rq, y1); o.lineTo(x0 + rl, y1); o.quadraticCurveTo(x0, y1, x0, y1 - rl); o.lineTo(x0, y0 + rl); o.quadraticCurveTo(x0, y0, x0 + rl, y0); return o; };
    const loop = rr(new THREE.Shape(), 0, -gh / 2, gw, gh / 2, 0.0015, 0.0065); loop.holes.push(rr(new THREE.Path(), 0.0112, -gh / 2 + 0.0225, 0.0262, gh / 2 - 0.0225, 0.0012, 0.0012));
    const lg = new THREE.ExtrudeGeometry(loop, { depth: 0.0054, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 3, curveSegments: 8 }); lg.rotateY(-tilt);
    const foot = new THREE.Shape(); foot.moveTo(0, 0); foot.lineTo(gw * Math.cos(tilt) - 0.004, 0); foot.lineTo(gw * Math.cos(tilt) - 0.004, gw * Math.sin(tilt) - 0.001); foot.closePath();        // closed ends under the loop
    const fg = new THREE.ExtrudeGeometry(foot, { depth: 0.0165, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 2 }).rotateX(Math.PI / 2);
    const grip = new THREE.Mesh(mergeAt([[lg, [0, 0, 0.0012]], ...[gh / 2 - 0.0030, -gh / 2 + 0.0195].map((y) => [fg, [0.0015, y, 0.0005]])]), new THREE.MeshPhysicalMaterial({ name: 'fridgeHandle', color: 0x0d0d0e, roughness: 0.34, specularIntensity: 0.8 })); grip.name = 'fridgeHandle';
    grip.position.set(-w + 0.0025, gy, 0.0402); grip.castShadow = true; pivot.add(grip);
    // hinge pin on the outer corner
    { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.034, 14), mat('satinNickel')); pin.position.set(0.004, withBins ? dh / 2 - 0.012 : dh / 2 - 0.017, 0.044); pivot.add(pin); }
    // white bins with round corners between the ribs: three on the fridge door (6518, maker's pictures), one low on the freezer door (user)
    const bins = withBins ? [[1.9620, 0.1120, 0.0740], [2.1750, 0.1000, 0.0760], [2.5040, 0.0980, 0.0680]] : [[2.8290, 0.0960, 0.0680]], bx0 = xa + RIB * 0.55, bx1 = xb - RIB * 0.55;
    for (const [y, h, d] of bins) { const m = wall(doorBin(bx1 - bx0, d, h), wt, withBins ? 'fridgeDoorBin' : 'freezerDoorBin'); m.position.set((bx0 + bx1) / 2, y - ym, FACE); m.castShadow = true; back.add(m); }
    if (withBins) back.add(stockDoor({ w, ys: bins.map(([y]) => y - ym + 0.0032), z: FACE - 0.0365 }));
    const act = new Actuator({
      duration: 0.75, ease: ease.inOutCubic,
      // it turns on the pin at its outer corner, 4 cm in front of the gasket: on an axis at the gasket its thick edge swung into the pantry's fronts beside it
      apply: (e) => { const a = e * THREE.MathUtils.degToRad(110), x = HX - 0.040 * Math.sin(a), z = 0.004 + 0.040 * (1 - Math.cos(a)); pivot.rotation.y = a; pivot.position.x = x; pivot.position.z = z; if (withBins) { lightHinge[0] = -x; lightHinge[1] = K.KF - z; } },
      onStart: (tg) => { playSfx(tg > 0 ? 'click' : 'whoosh', pivot, { zone: 'camper', volume: 0.4 }); },
      onArrive: (tg) => { if (tg === 0) { playSfx('thunk', pivot, { zone: 'camper', volume: 0.55 }); } },
    });
    pivot.userData.entry = registerInteractable([panel, grip], {
      id, label, group: G, action: () => act.toggle(),
      state: () => (act.isOpen ? 'Open' : 'Closed'), verb: () => (act.isOpen ? 'Close' : 'Open'),
    }); addFront({ act, node: pivot, parts: [panel, grip], angle: THREE.MathUtils.degToRad(110), name: label });
    if (!app.lite) { act.glass = darkGlass(app, w - 0.012, dh - 0.012); act.glass.position.set(-w / 2, 0, 0.0406); act.glass.visible = false; pivot.add(act.glass); }     // the door's own reflection, wherever it swings
    act.pivot = pivot; act.back = back; return act;
  };
  const freezer = mkDoor(split + 0.003, yt - RIM.t - 0.002, 'kitchen.freezerDoor', 'Freezer door', false);
  const fridge = mkDoor(yb + RIM.b + 0.002, split - 0.003, 'kitchen.fridgeDoor', 'Fridge door', true);

  // both shut, the doors lie in one plane and share one reflection; with either one open, each door mirrors for itself (user)
  if (!app.lite) {
    const ga = yb + RIM.b + 0.008, gz = yt - RIM.t - 0.008, glass = darkGlass(app, DW - 0.012, gz - ga); glass.position.set(HX - DW / 2, (ga + gz) / 2, 0.0446); run.add(glass);
    app.onUpdate(() => { const pair = freezer.raw < 0.001 && fridge.raw < 0.001; glass.visible = pair; freezer.glass.visible = fridge.glass.visible = !pair; });
  }

  // ---- interior light: a white housing on the right wall between the two upper shelves, its lens at the back, on the end toward the door the black eye that sees the door open (6518, maker's
  // pictures). A small bulb: at seven times its strength the lining burned out to plain white, and because the eye settles on the brightest part of what it sees, the room went dark as soon
  // as the open box filled the view
  const wallX = tx1 - 0.0122, HD = 0.0160;
  { const round = (a, b, c, d, r) => { const o = new THREE.Shape(); o.moveTo(a + r, c); o.lineTo(b - r, c); o.quadraticCurveTo(b, c, b, c + r); o.lineTo(b, d - r); o.quadraticCurveTo(b, d, b - r, d); o.lineTo(a + r, d); o.quadraticCurveTo(a, d, a, d - r); o.lineTo(a, c + r); o.quadraticCurveTo(a, c, a + r, c); return o; };
    const out = (sh, depth, bevel) => new THREE.ExtrudeGeometry(sh, { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8 }).rotateY(-Math.PI / 2);      // drawn in z and y, it grows from the wall into the box
    const body = new THREE.Shape(); body.moveTo(-0.252, 2.3650); body.lineTo(-0.150, 2.3615); body.quadraticCurveTo(-0.1450, 2.3615, -0.1450, 2.3660); body.lineTo(-0.1450, 2.3930); body.bezierCurveTo(-0.1450, 2.4010, -0.1570, 2.3990, -0.1570, 2.4070); body.lineTo(-0.1570, 2.4300); body.quadraticCurveTo(-0.1570, 2.4345, -0.1620, 2.4345); body.lineTo(-0.252, 2.4335); body.closePath();
    inF.add(wall(mergeAt([[out(round(-0.2610, -0.1150, 2.3587, 2.4581, 0.0120), 0.0022, 0.0010), [wallX, 0, 0]], [out(body, HD, 0.0022), [wallX, 0, 0]]]), liner, 'fridgeLampHousing'));
    inF.add(wall(mergeAt([[lathe([[0, 0.0011], [0.0036, 0.0010], [0.0044, 0]].reverse(), 16).rotateX(Math.PI / 2).scale(1, 1.55, 1), [wallX - 0.0085, 2.4180, -0.1571]]]), frameM, 'fridgeLampEye'), wall(mergeAt([[lathe([[0, 0.0003], [0.0042, 0.0003], [0.0046, 0]].reverse(), 18).rotateZ(Math.PI / 2), [wallX - HD, 2.3900, -0.1600]]]), grey, 'fridgeLampPlug')); }
  const lens = meshBox(0.0030, 0.0420, 0.0410, new THREE.MeshStandardMaterial(), [wallX - HD - 0.0008, 2.4105, -0.2290], { cast: false, r: 0.0012, tile: 1 }); lens.name = 'fridgeLens'; inF.add(lens);
  const fl = createLight({ id: 'int.fridgeLight', label: 'Fridge light', group: 'Lights', parent: run, position: [tx1 - 0.1000, 2.4105, -0.2200], kind: 'point', color: 0xfff3da, intensity: 0.028, distance: 1.3, lenses: [lens], lensGlow: 1.2, register: false });
  if (fl.light) fl.light.userData.cell = { min: [-tx1, fA, K.KF], max: [-tx0, fZ, K.KF + TUB.deepF], hinge: lightHinge, angle: () => fridge.pivot.rotation.y };      // rig axes (the run is turned round): its light leaves only through its own doorway
  // no lamp in the freezer: the maker lights the fridge part only, and none of his pictures of the open freezer shows one

  // ---- the box with the buttons: on the dark front above the freezer's opening, behind the freezer door (user). Its form, lettering and places follow the maker's manual for this model (81829, fig. 1):
  // ON/OFF, AUTO/GAS, a lamp for AUTO and one for CHECK. The lamps are amber (user)
  const BW = 0.2150, BH = 0.0340, BD = 0.0150, panelG = new THREE.Group(); panelG.name = 'fridgePanel'; panelG.position.set(0.7340, 3.2075, BD - 0.0005); inZ.add(panelG);
  panelG.add(Object.assign(meshBox(BW, BH, BD, satin, [0, 0, -BD / 2], { r: 0.0035, tile: 1 }), { name: 'fridgeStrip' }));
  const bx = (mm) => -BW / 2 + mm / 237 * BW, P = { on: bx(24), gas: bx(64.5), auto: bx(56), check: bx(76) }, up = 0.0052;
  { const c = document.createElement('canvas'), W = 2048, H = 312, k = W / 0.205; c.width = W; c.height = H; const q = c.getContext('2d'); q.fillStyle = q.strokeStyle = '#a9acae'; q.textBaseline = 'middle'; const T = (t, x, y, px, al = 'center') => { q.font = `400 ${px}px Arial, Helvetica, sans-serif`; q.textAlign = al; q.fillText(t, W / 2 + x * k, H / 2 - y * k); }, sym = (x, y, high) => { const a = W / 2 + x * k, b = H / 2 - y * k, h = high ? 15 : 7; q.fillRect(a - 17, b + 8, 34, 4); q.fillRect(a - 10, b + 8 - h, 20, h); };      // the two little signs: button in, button out
    T('ON', P.on, up + 0.0008, 25); T('OFF', P.on, -up - 0.0012, 25); T('AUTO', P.auto - 0.0030, up + 0.0004, 25, 'right'); T('CHECK', P.check + 0.0030, up + 0.0004, 25, 'left'); T('GAS', P.gas, -up - 0.0012, 25); T('AUTOMATIC TEMPERATURE CONTROL', bx(163), 0, 25); sym(P.on - 0.0092, up + 0.0008, false); sym(P.on - 0.0092, -up - 0.0012, true); sym(P.gas - 0.0080, -up - 0.0012, true);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.205 * H / W), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.0002; m.userData.noPick = true; m.name = 'fridgeStripText'; panelG.add(m); }
  const IN = 0.0008, OUT = 0.0026, keyM = new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.62 }), key = (x, name) => { panelG.add(Object.assign(plate(0.0132, 0.0062, 0.0010, 0.0030, frameM), { name: 'fridgeKeyWell' })); panelG.children.at(-1).position.set(x, 0, 0.0001); const k = plate(0.0114, 0.0044, 0.0060, 0.0022, keyM); k.position.set(x, 0, IN); k.name = name; panelG.add(k); return k; };
  const leds = [P.auto, P.check].map((x) => { const l = plate(0.0032, 0.0012, 0.0008, 0.0006, new THREE.MeshStandardMaterial({ color: 0x4a3a1c, roughness: 0.4, emissive: 0xff7a06, emissiveIntensity: 0 })); l.position.set(x, up, 0.0003); l.name = 'fridgeLamp'; panelG.add(l); return l; });
  const mode = { on: true, gas: false }, press = (k, down) => { k.position.z = down ? IN : OUT; playSfx('click', panelG, { zone: 'camper', volume: 0.4 }); };      // they latch: in is ON and AUTO, out is OFF and GAS
  const running = () => { const src = activeSource(); return `${mode.on ? (mode.gas ? 'Gas only' : 'Auto') : 'Off'}${mode.on ? ` · running on ${src || 'nothing (no power)'}` : ''}`; };
  { const k = key(P.on, 'fridgePowerKey'); registerInteractable(k, { id: 'kitchen.fridgePower', label: 'Fridge on/off', group: G, action: () => { mode.on = !mode.on; press(k, mode.on); }, state: running, verb: () => (mode.on ? 'Turn off' : 'Turn on') }); }
  { const k = key(P.gas, 'fridgeModeKey'); registerInteractable(k, { id: 'kitchen.fridgeMode', label: 'Fridge auto/propane', group: G, action: () => { mode.gas = !mode.gas; press(k, !mode.gas); }, state: running, verb: () => (mode.gas ? 'Switch to auto' : 'Switch to propane') }); }
  function activeSource() {
    if (!mode.on || !has12V()) return null;
    return !mode.gas && has120V() ? '120V' : hasPropane() ? 'propane' : null;      // AUTO: shore power or generator first, else propane
  }
  app.onUpdate(() => {
    const src = activeSource();
    const live = mode.on && has12V(); [live && !mode.gas, live && !src].forEach((v, i) => { leds[i].material.emissiveIntensity = v ? 0.10 : 0; });      // CHECK: nothing to run on
    setPropaneDraw('fridge', src === 'propane' ? 1200 : 0);
    setLoad('fridgeBoard', src ? 0.4 : 0);
    { const on = fridge.raw > 0.004 && has12V(); if (fl.on !== on) fl.set(on); }      // burns while the door is open and there is power
  });
  app.onUpdate(() => { inF.visible = fridge.back.visible = fridge.raw > 0.001; inZ.visible = freezer.back.visible = freezer.raw > 0.001; });   // nothing to draw behind shut doors
  return { freezer, fridge };
}
