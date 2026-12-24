// Plumbing bay behind the driver side's rear lower door, rebuilt after 3063 (from the rear), 3064 (from the front, lamp on)
// and 2701 (from above). The three cameras were solved together on 30 shared points, the scale set by the 2.54 mm holes of the
// sensor board and the 3" drain; positions below are those measurements in metres: x toward the rear, y up from the middle
// of the door, z out of the opening. The whole is set 8 % larger, because the door here is larger than the one in the photos.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mergeGeometries } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, bufferLoop, playSfx } from '../../core/audio.js';
import { sys, dumpTank, has12V } from '../../core/systems.js';
import { createLight } from '../../core/lights.js';
import { rng } from '../../core/noise.js';
import { buildHatch } from './hatch.js';
import { SHEET } from './hatch-parts.js';
import { labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { relight, boxMat, boxFill } from './hatch-light.js';
import { sewerOutlet } from './sewer.js';
import { Kit, M, stand, route, pipe, turned, rod, slab, skin, PEX, nut, pex, crimp, fitting, ballValve, tHandle, stud, screw, grommet, wire, ribbedHose, sealant, ovalLight } from './plumbing-parts.js';

const OC = OPENINGS.compartments, G = 1;
const X0 = -0.389, X1 = 0.322, FLOOR = -0.235, TOP = 0.25, BACK = -0.553;   // inside of the bay
const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
const SX = -0.068, SZ = -0.222;                                             // axis of the 3" drain

/** Printed or drawn surface: canvas texture (mipmapped, so fine print turns grey instead of flickering). */
function print(w, h, draw, { px = 3600, clear = false, rough = 0.45, metal = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d'); draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal, ...(clear ? { transparent: true, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) });
}
const put = (parent, geo, m, mx, name) => { const o = new THREE.Mesh(geo, m); if (mx) o.applyMatrix4(mx); if (name) o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
/** Matrix for flat prints: centre p, normal n, text's up u. */
const face = (p, n, u) => { const z = new THREE.Vector3(...n), y = new THREE.Vector3(...u), x = y.clone().cross(z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p); };
/** Raised lettering moulded in black plastic: a light upper edge, a dark lower one. */
const emboss = (g, draw, H) => { const o = H * 0.012; g.save(); g.translate(-o, -o); draw(g, 'rgba(140,142,146,0.34)'); g.restore(); g.save(); g.translate(o, o); draw(g, 'rgba(0,0,0,0.6)'); g.restore(); };
const waves = (g, x, y, w, s) => { for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(x + w * i / 24, y + k * s * 1.7 + Math.sin(i / 24 * Math.PI * 5) * s * 0.45); g.stroke(); } };

// ---------------------------------------------------------------------------
// Drain: tank outlet, 3" stack through the floor, slide valve; the grey tank's 1 1/2" line joins it below the valve.
function drain(B) {
  const k = new Kit(), hubs = (p, d, r = 0.0286, L = 0.024) => k.add(M.abs, rod(r, L, 28, 0.0012), stand(p, d));
  k.add(M.caulk, sealant(0.0650, 0.0085, 0.0125, 2), [SX, FLOOR, SZ]);
  k.add(M.abs, turned([[0.066, FLOOR], [0.066, FLOOR + 0.010], [0.0635, FLOOR + 0.013], [0.0635, FLOOR + 0.013], [0.0508, FLOOR + 0.014], [0.0508, FLOOR + 0.014], [0.0508, -0.2065], [0.0508, -0.2065], [0.0445, -0.2065], [0.0445, -0.2065], [0.0445, -0.150], [0.0445, -0.150],
    [0.0508, -0.150], [0.0508, -0.150], [0.0508, -0.134]], 48), [SX, 0, SZ]);
  k.add(M.abs, turned([[0.0508, -0.096], [0.0508, -0.0755], [0.0508, -0.0755], [0.0445, -0.0745], [0.0445, -0.0745], [0.0445, -0.022], [0.0445, -0.022], [0.0506, -0.022], [0.0506, -0.022], [0.0515, -0.020], [0.0515, 0.0245], [0.0505, 0.0265], [0.0505, 0.0265], [0.0462, 0.0268], [0.0462, 0.0268], [0.0462, 0.0365], [0.0462, 0.0365], [0.0440, 0.0365]], 48), [SX, 0, SZ]);
  k.add(M.abs, pipe(route([[SX, 0.034, SZ], [SX, 0.128, SZ], [0.044, 0.128, SZ]], 0.080, 12), 0.0445, 36));
  k.add(M.abs, rod(0.0515, 0.026, 40, 0.0015), stand([0.010, 0.128, SZ], X)); k.add(M.absDull, rod(0.064, 0.008, 40, 0.002), stand([0.035, 0.128, SZ], X));   // hub and flange on the tank's side
  for (const y of [-0.0752, -0.2060]) k.add(M.glue, new THREE.TorusGeometry(0.0468, 0.0017, 8, 56).rotateX(Math.PI / 2), [SX, y, SZ]);   // green cement in the joints
  // grey line, 48 mm pipe: branch, elbow, its own slide valve standing up, pipe along the front wall, through that wall
  const y = -0.184, gx = -0.334, gz = -0.336;
  hubs([SX - 0.03, y, SZ], NX, 0.0305, 0.044); k.add(M.abs, pipe(route([[SX - 0.05, y, SZ], [gx, y, SZ], [gx, y, gz + 0.012]], 0.038, 10), 0.0242, 28));
  hubs([gx + 0.063, y, SZ], NX); hubs([gx, y, SZ - 0.038], NZ);
  k.add(M.greyPipe, pipe(route([[gx, y, gz - 0.012], [gx, y, -0.505], [X0, y, -0.505]], 0.036, 10), 0.0242, 28)); hubs([gx, y, gz - 0.012], NZ, 0.0286, 0.020); k.add(M.greyPipe, rod(0.0286, 0.022, 28, 0.0012), stand([gx, y, -0.446], NZ));
  grommet(k, [X0, y, -0.505], X, 0.0246); k.add(M.wood, slab(0.07, 0.022, 0.03, 0.002), [gx, FLOOR, -0.41]);   // block under the pipe
  for (const s of [-1, 1]) k.add(M.absDull, slab(0.076, 0.0065, 0.078, 0.008), new THREE.Matrix4().makeTranslation(gx, y + 0.001, gz + s * 0.0125 - 0.00325).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  k.add(M.abs, slab(0.068, 0.118, 0.018, 0.003), [gx, y - 0.036, gz]); k.add(M.abs, slab(0.076, 0.012, 0.026, 0.004, 0.002), [gx, y + 0.080, gz]); k.add(M.abs, rod(0.0085, 0.009, 6), [gx, y + 0.092, gz]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) stud(k, [gx + sx * 0.030, y + sy * 0.031, gz + 0.016], Z, 0.62);
  k.build(B, 'plumbingDrain');

  // 3" slide valve: two clamped plates, blade housing toward the door, end cap; it sits 3.5° askew on the pipe (2701)
  const v = new THREE.Group(), kv = new Kit(), W = 0.0945; v.position.set(SX, 0, SZ); v.rotation.y = 0.061; B.add(v);
  kv.add(M.abs, slab(0.118, 0.0075, 0.118, 0.016), [0, -0.1035, 0]); kv.add(M.abs, slab(0.118, 0.0075, 0.118, 0.016), [0, -0.1355, 0]);
  kv.add(M.abs, slab(W, 0.0245, 0.195, 0.003, 0.0018), [0, -0.128, 0.0425]); kv.add(M.abs, slab(W + 0.007, 0.030, 0.016, 0.003, 0.0026), [0, -0.1305, 0.1435]); kv.add(M.abs, slab(W + 0.0035, 0.0275, 0.005, 0.002, 0.001), [0, -0.1293, 0.1335]);
  for (const x of [-0.034, 0.034]) kv.add(M.abs, slab(0.030, 0.0025, 0.0035, 0.001, 0.0005), new THREE.Matrix4().makeTranslation(x * 0.62, -0.1036, 0.066).multiply(new THREE.Matrix4().makeRotationY(x > 0 ? 0.09 : -0.09)));   // low ridge in front of the hub
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { kv.add(M.abs, rod(0.0088, 0.044, 18), [sx * 0.0495, -0.139, sz * 0.0465]); kv.add(M.post, rod(0.0092, 0.0065, 18), [sx * 0.0495, -0.1455, sz * 0.0465]); stud(kv, [sx * 0.0495, -0.095, sz * 0.0465], Y); }
  kv.add(M.abs, rod(0.0105, 0.008, 6, 0.001), stand([0, -0.1155, 0.1515], Z));
  const body = kv.build(v, 'blackValveBody');
  body.push(put(v, new THREE.PlaneGeometry(0.088, 0.066), print(0.088, 0.066, (g, w, h) => emboss(g, (q, c) => { q.fillStyle = q.strokeStyle = c; q.lineWidth = h * 0.011; q.textAlign = 'center';
    q.font = `bold ${h * 0.21}px Verdana, Arial, sans-serif`; q.fillText('bristol', w / 2, h * 0.27); waves(q, w * 0.04, h * 0.13, w * 0.2, h * 0.045); waves(q, w * 0.76, h * 0.13, w * 0.2, h * 0.045);
    q.font = `${h * 0.095}px Arial, sans-serif`; q.fillText('Made in USA', w / 2, h * 0.52); q.font = `${h * 0.08}px Arial, sans-serif`; q.fillText('3"  ·  301', w / 2, h * 0.71); q.fillText('ASME UC-24  CSA Z240.3.2', w / 2, h * 0.89); }, h), { clear: true, px: 5000, rough: 0.35 }), face([0, -0.1034, 0.0985], Y, Z), 'valveText'));   // reads from the pipe's side
  { // bar-code sticker, aslant on the coupling (3063, 2701)
    const st = print(0.014, 0.047, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e6e5e0'; g.beginPath(); g.roundRect(0, 0, w, h, w * 0.14); g.fill(); g.fillStyle = '#17181a'; const r = rng(5); for (let y = h * 0.1; y < h * 0.88;) { const t = 2 + r() * 5; g.fillRect(w * 0.42, y, w * 0.4, t); y += t + 2 + r() * 5; } g.save(); g.translate(w * 0.26, h * 0.5); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.font = `${w * 0.2}px Arial`; g.fillStyle = 'rgba(23,24,26,0.38)'; g.fillRect(-h * 0.36, -w * 0.07, h * 0.5, w * 0.09); g.fillRect(-h * 0.36, w * 0.08, h * 0.32, w * 0.07); g.restore(); }, { px: 5000, clear: true });
    put(B, skin(0.0518, -1.77, -1.50, 0.047, { skew: -0.42, up: true }), st, new THREE.Matrix4().makeTranslation(SX, -0.020, SZ).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), 'couplingSticker'); }

  // handles: only these move
  const bh = new THREE.Group(), gh = new THREE.Group();
  { const q = new Kit(); q.add(M.abs, tHandle(0.068, 0.0275, { deep: 0.0148 }), stand([0, 0, 0], Z)); q.add(M.abs, turned([[0.0098, -0.006], [0.0105, -0.005], [0.0105, 0.0035], [0.0094, 0.0048], [0.0094, 0.0048], [0, 0.0048]], 20), stand([0, 0, 0], Z)); q.add(M.zinc, rod(0.0032, 0.085, 12), stand([0, 0, 0.002], NZ));
    bh.position.set(0, -0.1155, 0.1605); v.add(bh); bh.userData.parts = q.build(bh, 'blackValveHandle');
    bh.userData.parts.push(put(bh, new THREE.PlaneGeometry(0.06, 0.0112), print(0.06, 0.0112, (g, w, h) => emboss(g, (c, col) => { c.fillStyle = c.strokeStyle = col; c.lineWidth = h * 0.06; c.textAlign = 'center'; c.font = `bold ${h * 0.72}px Verdana, Arial`; c.fillText('bristol', w / 2, h * 0.72); waves(c, w * 0.05, h * 0.28, w * 0.18, h * 0.16); waves(c, w * 0.77, h * 0.28, w * 0.18, h * 0.16); }, h * 2), { clear: true, px: 7000, rough: 0.35 }), new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(0, 0, 0.02765), 'handleText')); }
  { const q = new Kit(); q.add(M.absDull, tHandle(0.040, 0.026, { e: 0.0125, fold: 0.012, t: 0.0072, sw: 0.0055, deep: 0.012 })); q.add(M.zinc, rod(0.0026, 0.06, 12), stand([0, 0.001, 0], NY));
    gh.position.set(gx, y + 0.1005, gz); gh.userData.y = gh.position.y; B.add(gh); gh.userData.parts = q.build(gh, 'greyValveHandle'); }
  const gBody = put(B, slab(0.071, 0.070, 0.0205, 0.003), M.abs, new THREE.Matrix4().makeTranslation(gx, y + 0.008, gz), 'greyValveBody');   // the part of the housing one can click
  return { v, body, bh, gh, gBody };
}

// ---------------------------------------------------------------------------
// Tank above the pump, with the level probes and their wires; the lining in front of the forward wall.
function tankAndWalls(B, T) {
  const k = new Kit(), tx = 0.043, ty = 0.037, tz = -0.110;
  k.add(M.tank, slab(X1 - tx + 0.012, TOP - ty + 0.01, 0.43, 0.010, 0.006), [(X1 + tx + 0.012) / 2, ty, tz - 0.215]);
  put(B, new THREE.PlaneGeometry(0.262, 0.196), print(0.262, 0.196, (g, w, h) => { const r = rng(17); g.fillStyle = '#696661'; g.fillRect(0, 0, w, h);   // moulded edge round the face, wiped dust (3063, 2701)
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, R = (0.04 + r() * 0.16) * w, a = 0.012 + r() * 0.03, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() > 0.35 ? `rgba(150,152,156,${a})` : `rgba(0,0,0,${a * 2})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, L = 12 + r() * 60; g.strokeStyle = `rgba(178,176,168,${0.05 + r() * 0.13})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + r() * 12, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } { const q = g.createLinearGradient(0, h * 0.86, 0, h); q.addColorStop(0, 'rgba(170,168,160,0)'); q.addColorStop(1, 'rgba(170,168,160,0.30)'); g.fillStyle = q; g.fillRect(0, h * 0.86, w, h * 0.14); }
    for (const [d, c] of [[0, 'rgba(120,122,126,0.20)'], [2.5, 'rgba(0,0,0,0.35)']]) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); g.roundRect(w * 0.035 + d, -h * 0.2, w * 1.2, h * 1.12 + d, w * 0.03); g.stroke(); } }, { px: 2400, rough: 0.48 }), new THREE.Matrix4().makeTranslation(tx + 0.142, ty + 0.108, tz + 0.0003), 'tankFace');
  const probe = (x, y) => { k.add(M.probe, turned([[0.0122, 0], [0.0122, 0.0016], [0.0108, 0.0028], [0.0108, 0.0028], [0, 0.0030]], 28), stand([x, y, tz], Z)); screw(k, [x, y, tz + 0.0028], Z, 0.0036); k.add(M.zinc, turned([[0.0026, 0], [0.0026, 0.0065], [0, 0.007]], 10), stand([x, y, tz + 0.003], Z)); };
  probe(0.057, 0.120); probe(0.172, 0.077);
  { const lug = (x, y, a) => { const m = new THREE.Matrix4().makeTranslation(x, y, tz + 0.0055).multiply(new THREE.Matrix4().makeRotationZ(a)); k.add(M.zinc, slab(0.012, 0.0011, 0.006, 0.002, 0.0003).rotateX(Math.PI / 2), m.clone().multiply(new THREE.Matrix4().makeTranslation(0.004, 0, 0))); k.add(M.zinc, rod(0.0020, 0.008, 10), m.clone().multiply(stand([0.008, 0, 0.0006], X))); }; lug(0.057, 0.120, 0.1); lug(0.172, 0.077, 1.5); }
  // both wires go up to the grey connector under the roof of the bay (3064); a red wire nut hangs beside it
  const jx = 0.186, jy = 0.196;
  wire(k, M.wYellow, [[0.071, 0.1215, tz + 0.0065], [0.088, 0.123, tz + 0.012], [0.105, 0.139, tz + 0.009], [0.128, 0.156, tz + 0.007], [0.160, 0.163, tz + 0.009], [0.177, 0.172, tz + 0.011], [jx - 0.004, jy - 0.008, tz + 0.012]], 0.0014, 40);
  wire(k, M.wWhite, [[0.1725, 0.092, tz + 0.0065], [0.171, 0.108, tz + 0.012], [0.177, 0.135, tz + 0.010], [0.183, 0.158, tz + 0.011], [0.182, 0.176, tz + 0.012], [jx + 0.003, jy - 0.008, tz + 0.012]], 0.0014, 36);
  k.add(M.wWhite, slab(0.028, 0.030, 0.018, 0.003), [jx, jy - 0.010, tz + 0.0115]); for (const x of [-0.008, 0, 0.008]) k.add(M.zinc, rod(0.0024, 0.003, 10), stand([jx + x, jy + 0.010, tz + 0.0205], Z));
  wire(k, M.wBlack, [[jx, jy + 0.018, tz + 0.012], [jx + 0.004, jy + 0.035, tz + 0.012], [jx + 0.002, TOP, tz + 0.014]], 0.0028, 12);
  wire(k, M.wWhite, [[jx + 0.011, jy - 0.008, tz + 0.012], [jx + 0.019, jy - 0.026, tz + 0.014], [jx + 0.030, jy - 0.030, tz + 0.012]], 0.0014, 14); wire(k, M.wRed, [[jx + 0.012, TOP, tz + 0.016], [jx + 0.022, jy + 0.020, tz + 0.016], [jx + 0.030, jy - 0.030, tz + 0.012]], 0.0014, 14);
  k.add(M.wRed, turned([[0.0036, 0], [0.0058, 0.002], [0.0056, 0.009], [0.0040, 0.0155], [0, 0.017]], 14), stand([jx + 0.028, jy - 0.027, tz + 0.012], [0.35, -1, 0]));
  // cables along the rear wall beside the door, held by a yellow tie (3064)
  wire(k, M.wWhite, [[0.292, TOP, -0.075], [0.297, 0.185, -0.07], [0.312, 0.150, -0.062], [X1 - 0.004, 0.142, -0.058]], 0.0024, 20); wire(k, M.wWhite, [[0.302, TOP, -0.088], [0.306, 0.196, -0.085], [0.318, 0.168, -0.076], [X1 - 0.004, 0.160, -0.072]], 0.0024, 20);
  wire(k, M.wBlue, [[0.318, TOP, -0.080], [0.322, 0.20, -0.082], [0.322, 0.10, -0.084], [X1 - 0.004, 0.066, -0.086]], 0.0030, 20); k.add(M.wYellow, slab(0.022, 0.0052, 0.013, 0.002, 0.0008), [0.322, 0.112, -0.083]);
  for (const [y, z] of [[0.142, -0.058], [0.160, -0.072], [0.066, -0.086]]) grommet(k, [X1, y, z], NX, 0.0035);
  wire(k, M.wWhite, [[0.120, ty + 0.002, -0.300], [0.126, 0.000, -0.312], [0.150, -0.045, -0.328], [0.186, -0.079, -0.345]], 0.0022, 18);                        // from under the tank to the pump (3064)
  k.build(B, 'plumbingTank');

  // black painted plywood floor: smooth, with scuffs and white dust (2701)
  const fw = X1 - X0, fd = -BACK - 0.018;
  put(B, new THREE.PlaneGeometry(fw, fd), print(fw, fd, (g, w, h) => { const r = rng(31); g.fillStyle = '#3b3938'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, R = (0.03 + r() * 0.13) * w, a = 0.02 + r() * 0.05, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() > 0.5 ? `rgba(140,134,124,${a})` : `rgba(0,0,0,${a * 2.5})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 1500; i++) { const e = r() < 0.6 ? 1 - r() * r() * 0.5 : r(); g.fillStyle = `rgba(214,208,196,${0.15 + r() * r() * 0.75})`; const q = 0.7 + r() * 1.6; g.fillRect(r() * w, e * h, q, q); }
    g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, L = 30 + r() * 130; g.strokeStyle = `rgba(150,146,138,${0.05 + r() * 0.12})`; g.lineWidth = 0.8 + r() * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + r() * 24, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  }, { px: 2700, rough: 0.6 }), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition((X0 + X1) / 2, FLOOR + 0.0004, -0.018 - fd / 2), 'bayFloor');
  // silver-grey sheet with a fine soft crinkle on the forward wall (3063); behind the pump a plain mid-grey panel (3064)
  const speck = print(0.25, 0.25, (g, w, h) => { const r = rng(21); g.fillStyle = '#5f6163'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, L = 3 + r() * 9, up = r() > 0.5; g.strokeStyle = up ? `rgba(150,152,155,${0.06 + r() * 0.10})` : `rgba(44,45,47,${0.06 + r() * 0.10})`; g.lineWidth = 1.5 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + r() * 4, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } }, { px: 2048, rough: 0.5, metal: 0.25 });
  speck.map.wrapS = speck.map.wrapT = THREE.RepeatWrapping;
  const sheet = (w, h, m, M2 = speck) => { const g = new THREE.BoxGeometry(w, h, 0.004), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 0.25, u.getY(i) * h / 0.25); put(B, g, M2, m, 'baySheet'); };
  sheet(0.455, TOP - FLOOR - 0.03, face([X0 + 0.002, 0.018, -0.2375], X, Y)); sheet(0.215, 0.36, face([0.115, -0.053, BACK + 0.002], Z, Y), new THREE.MeshStandardMaterial({ color: 0x46484a, roughness: 0.6 }));
}

// ---------------------------------------------------------------------------
// Jack controller on the forward wall (3063): black box, printed cover, fuses behind a window, wires on its rear side.
function controller(B) {
  const k = new Kit(), x = X0 + 0.004, y0 = -0.012, z0 = -0.186, w = 0.104, h = 0.112, d = 0.040, cz = z0 - w / 2;
  k.add(M.absDull, slab(h + 0.014, d, w + 0.022, 0.004), new THREE.Matrix4().makeTranslation(x, y0 + h / 2, cz).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)));
  for (const s of [-1, 1]) screw(k, [x + d, y0 - 0.002, cz + s * (w / 2 + 0.006)], X, 0.003);
  const fz = cz + 0.004 - 0.012;
  for (let i = 0; i < 5; i++) k.add(M.fuse, slab(0.0052, 0.0160, 0.0034, 0.0008, 0.0004), new THREE.Matrix4().makeTranslation(x + d + 0.0002, y0 + 0.0020, fz + 0.012 - i * 0.0072).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
  // earth and battery cables loop from the box's rear side up the wall; the harness goes up beside them; red/black pair runs along to its hole
  const s = z0 - w - 0.010;
  for (const [m, y, dz, r] of [[M.wGreen, 0.006, 0.052, 0.0032], [M.wBlack, 0.012, 0.030, 0.0032]]) { wire(k, m, [[x + 0.022, y, s + 0.004], [x + 0.024, y, s - dz * 0.6], [x + 0.022, y + 0.030, s - dz], [x + 0.016, y + 0.085, s - dz * 0.86], [x + 0.010, 0.17, s - dz * 0.4], [x + 0.008, TOP, s - dz * 0.2]], r, 36); }
  for (const [i, y] of [0.040, 0.052, 0.064, 0.076].entries()) wire(k, M.wMaroon, [[x + 0.030, y, s + 0.004], [x + 0.032, y + 0.002, s - 0.012 - i * 0.002], [x + 0.022 + i * 0.002, y + 0.05, s - 0.014 - i * 0.003], [x + 0.012 + i * 0.003, 0.18, s - 0.006], [x + 0.012 + i * 0.003, TOP, s]], 0.0021, 24);
  for (const [m, dy] of [[M.wRed, 0], [M.wBlack, 0.0044]]) wire(k, m, [[x + 0.014, 0.018 + dy, s + 0.004], [x + 0.012, 0.017 + dy, s - 0.05], [x + 0.008, 0.020 + dy, s - 0.12], [X0 + 0.003, 0.024 + dy, -0.498]], 0.0021, 24);
  k.add(M.rubber, slab(0.018, 0.006, 0.026, 0.005), new THREE.Matrix4().makeTranslation(X0, 0.026, -0.498).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)));
  k.build(B, 'jackController');
  const cover = print(w, h, (g, W, H) => {
    const r = rng(9), T = (t, x, y, s, a = 'left', c = '#1d1e20', b = '') => { g.fillStyle = c; g.textAlign = a; g.font = `${b} ${s * H}px Arial, sans-serif`; g.fillText(t, x * W, y * H); }, lines = (x, y, w, n, s = 0.022) => { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(30,31,33,0.55)'; let q = x * W; const e = (x + w * (i === n - 1 ? 0.6 : 0.9 + r() * 0.1)) * W; while (q < e) { const l = (4 + r() * 16) * W / 400; g.fillRect(q, (y + i * s) * H, Math.min(l, e - q), H * 0.0085); q += l + W * 0.008; } } };
    g.fillStyle = '#b9b8b0'; g.fillRect(0, 0, W, H); g.fillStyle = '#17181a'; g.fillRect(0, 0, W * 0.36, H * 0.085); g.fillRect(W * 0.50, 0, W * 0.34, H * 0.052);   // notches with the plugs
    g.fillStyle = '#cfcfc9'; g.fillRect(W * 0.52, H * 0.004, W * 0.29, H * 0.040); g.fillStyle = '#26272a'; for (let i = 0; i < 16; i++) g.fillRect(W * (0.54 + i * 0.0165), H * 0.010, W * 0.006 * (1 + (i % 3)), H * 0.016); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8f909a' : '#4b4c55'; g.fillRect(W * (0.03 + i * 0.030), H * 0.062, W * 0.022, H * 0.026); }
    T('Install in a dry', 0.13, 0.145, 0.030, 'left', '#1d1e20', 'bold'); lines(0.32, 0.125, 0.42, 2); lines(0.17, 0.170, 0.58, 2); T('NOTE', 0.14, 0.232, 0.026, 'left', '#1d1e20', 'bold'); lines(0.22, 0.216, 0.52, 3);
    g.fillStyle = '#17181a'; g.beginPath(); g.moveTo(W * 0.285, H * 0.345); g.lineTo(W * 0.335, H * 0.295); g.lineTo(W * 0.345, H * 0.365); g.lineTo(W * 0.31, H * 0.385); g.closePath(); g.fill(); T('LiPPERT', 0.37, 0.378, 0.078, 'left', '#17181a', 'bold');
    g.fillStyle = '#c4a68e'; g.beginPath(); g.roundRect(W * 0.17, H * 0.425, W * 0.60, H * 0.285, W * 0.03); g.fill(); T('733513', 0.47, 0.495, 0.056, 'center', '#6b3326', 'bold'); T('UNIT, HC', 0.47, 0.540, 0.026, 'center', '#7a4a38'); T('REMOTE CONTROLLED', 0.47, 0.588, 0.030, 'center', '#7a4a38', 'bold'); T('4 JACK CAMPER', 0.47, 0.632, 0.030, 'center', '#7a4a38', 'bold'); T('ASSEMBLY', 0.47, 0.676, 0.028, 'center', '#7a4a38', 'bold');
    g.fillStyle = '#b48a28'; g.beginPath(); g.arc(W * 0.43, H * 0.747, W * 0.014, 0, 7); g.fill(); T('FUSES', 0.46, 0.760, 0.034, 'left', '#17181a', 'bold'); lines(0.10, 0.735, 0.24, 6, 0.024); lines(0.80, 0.16, 0.13, 3, 0.040); lines(0.80, 0.33, 0.13, 2); lines(0.80, 0.62, 0.13, 3, 0.036); lines(0.80, 0.80, 0.15, 4, 0.024);
    g.strokeStyle = '#17181a'; g.lineWidth = W * 0.012; g.strokeRect(W * 0.875, H * 0.44, W * 0.055, H * 0.085); g.fillStyle = '#17181a'; g.fillRect(W * 0.85, H * 0.40, W * 0.08, H * 0.012); g.fillRect(W * 0.85, H * 0.555, W * 0.08, H * 0.012);
    g.fillStyle = '#121315'; g.beginPath(); g.roundRect(W * 0.355, H * 0.815, W * 0.40, H * 0.185, W * 0.03); g.fill();
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(40,38,34,0.7)'; g.beginPath(); g.arc(r() * W, r() * H, W * (0.002 + r() * 0.005), 0, 7); g.fill(); }
  }, { px: 9000, rough: 0.4 });
  const o = put(B, new THREE.PlaneGeometry(w, h), cover, face([x + d + 0.0005, y0 + h / 2, cz], X, Y), 'controllerCover');
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x401010, emissive: 0xff2a10, emissiveIntensity: 0, roughness: 0.4 }); markDynamic(ledMat);
  put(B, new THREE.BoxGeometry(0.0012, 0.0050, 0.0030), ledMat, new THREE.Matrix4().makeTranslation(x + d + 0.0010, y0 + h - 0.0045, z0 - 0.012), 'controllerLed');      // the small red display is lit, the round lens beside the bar code is not (3063)
  put(B, new THREE.SphereGeometry(0.0030, 12, 8), new THREE.MeshStandardMaterial({ color: 0x5a1212, roughness: 0.3 }), new THREE.Matrix4().makeTranslation(x + d + 0.001, y0 + h + 0.0015, z0 - 0.043), 'controllerLens');
  return { cover: o, ledMat };
}

// ---------------------------------------------------------------------------
// Water lines: white fittings on blue and red PEX (3064, 2701). Returns the turning handles.
function water(B) {
  const k = new Kit(), H = {}, y = -0.200, z = -0.077, lo = -0.2145;
  // front line: from the forward wall past the first valve to the tee, elbow, back along the floor to the pump's outlet
  grommet(k, [X0, y, z], X, PEX); pex(k, M.blue, [[X0 - 0.004, y, z], [-0.036 - 0.0305, y, z]]); H.front = ballValve(k, B, [-0.036, y, z], X, Y); pex(k, M.blue, [[-0.036 + 0.0305, y, z], [0.134 - 0.026, y, z]]); crimp(k, [-0.180, y, z], X); crimp(k, [0.0915, y, z], X);
  { const half = new THREE.CylinderGeometry(0.0098, 0.0098, 0.165, 18, 1, false, -0.4, Math.PI * 0.86); k.add(M.wWhite, half, stand([X0 + 0.0835, y, z], X, 1.2)); }   // white bend support clipped over the pipe at the wall
  { const c = new THREE.Vector3(0.134, y, z), up = new THREE.Vector3(0, Math.cos(0.2), Math.sin(0.2)), at = (t) => c.clone().addScaledVector(up, t);                       // the riser leans 11° toward the door
    fitting(k, c, [X, NX, up], { legs: [0.026, 0.026, 0.026] }); pex(k, M.blue, [at(0.026), at(0.0495)]); H.riser = ballValve(k, B, at(0.080), up, X); pex(k, M.blue, [at(0.1105), at(0.122)]);
    const e = at(0.1575); fitting(k, e, [up.clone().negate(), NX], { legs: [0.0355, 0.036] }); k.add(M.white, turned([[0.0128, 0], [0.0138, 0.0008], [0.0138, 0.0118], [0.0128, 0.0162], [0.0098, 0.0196], [0.0055, 0.0214], [0, 0.0218]], 26), stand([e.x - 0.0345, e.y, e.z], NX)); }   // capped end
  pex(k, M.blue, [[0.160, y, z], [0.2145 - LEGX, y, z]]); fitting(k, [0.2145, y, z], [NX, NZ]);
  pex(k, M.blue, [[0.2145, y, z - LEGX], [0.215, (y + lo) / 2, -0.17], [0.215, lo, -0.2685 + LEGX]], 0.3); crimp(k, [0.2145, y - 0.0014, -0.1295], [0, 0.10, 1]); crimp(k, [0.215, lo + 0.0012, -0.2195], [0, 0.08, 1]);
  fitting(k, [0.215, lo, -0.2685], [Z, Y]); pex(k, M.blue, [[0.215, lo + LEGX, -0.2685], [0.215, -0.1295 - LEGX, -0.2685]]); fitting(k, [0.215, -0.1295, -0.2685], [NZ, NY], { first: 'swivel' });
  // hot line on the floor: from the rear wall, through the red valve, to the rear wall again behind the pump
  const rx = 0.262, rz = -0.335;
  grommet(k, [X1, lo, -0.056], NX, PEX); pex(k, M.red, [[X1 + 0.004, lo, -0.056], [rx + LEGX, lo, -0.056]]); fitting(k, [rx, lo, -0.056], [X, NZ]); pex(k, M.red, [[rx, lo, -0.056 - LEGX], [rx, lo, -0.214 + 0.0305]]); crimp(k, [rx, lo, -0.128], Z); H.hot = ballValve(k, B, [rx, lo, -0.214], Z, Y, M.redKnob);
  pex(k, M.red, [[rx, lo, -0.214 - 0.0305], [rx, lo, rz + LEGX]]); crimp(k, [rx, lo, -0.2715], Z); fitting(k, [rx, lo, rz], [Z, Y]); pex(k, M.red, [[rx, lo + LEGX, rz], [rx, -0.150, rz], [X1 + 0.004, -0.150, rz]], 0.022); grommet(k, [X1, -0.150, rz], NX, PEX);
  // suction line: along the rear wall from the pump's inlet, down beside the door, back along the floor through the blue valve
  const bx = 0.298, py = -0.1295;
  fitting(k, [0.215, py, -0.4315], [Z, X], { first: 'swivel' }); pex(k, M.blue, [[0.215 + LEGX, py, -0.4315], [bx - 0.028, py, -0.4315]]); fitting(k, [bx, py, -0.4315], [NX, Z], { legs: [0.028, LEGX] });
  pex(k, M.blue, [[bx, py, -0.4315 + LEGX], [bx, py, -0.128 - LEGX]]); fitting(k, [bx, py, -0.128], [NZ, NY]); pex(k, M.blue, [[bx, py - LEGX, -0.128], [bx, lo + LEGX, -0.128]]); fitting(k, [bx, lo, -0.128], [Y, NZ]);
  pex(k, M.blue, [[bx, lo, -0.128 - LEGX], [bx, lo, -0.212 + 0.0305]]); H.suction = ballValve(k, B, [bx, lo, -0.212], Z, Y, M.blueKnob); pex(k, M.blue, [[bx, lo, -0.212 - 0.0305], [bx, lo, BACK - 0.004]]); crimp(k, [bx, lo, -0.262], Z); grommet(k, [bx, lo, BACK], Z, PEX);
  // low-point drain at the forward wall: blue valve, coupler, a short barbed nipple
  const dz = -0.170, dx = -0.319;
  grommet(k, [X0, y, dz], X, PEX); pex(k, M.wWhite, [[X0 - 0.004, y, dz], [dx - 0.0305, y, dz]]); H.drain = ballValve(k, B, [dx, y, dz], X, Y, M.blueKnob); pex(k, M.greyPipe, [[dx + 0.0305, y, dz], [-0.262, y, dz]]); crimp(k, [-0.2755, y, dz], X); nut(k, [-0.262, y, dz], X);
  { const d = [1, -0.20, 0]; k.add(M.white, turned([[0.0092, 0], [0.0092, 0.0150], [0.0104, 0.0160], [0.0092, 0.0205], [0.0092, 0.0265], [0.0104, 0.0275], [0.0090, 0.0350], [0.0084, 0.0400], [0.0066, 0.0400], [0.0062, 0.0300]], 20), stand([-0.2440, y, dz], d)); k.add(M.wood, rod(0.0062, 0.0004, 14), stand([-0.2150, y - 0.0058, dz], d)); }      // goes on straight behind the nut and ends open above the floor (3063)
  // white coiled hose lying double on the floor, its plain end tied to the drain's nut with a clear clip (3063)
  k.add(M.coil, ribbedHose([[X0 - 0.004, FLOOR + 0.0085, -0.122], [-0.326, FLOOR + 0.0072, -0.128], [-0.240, FLOOR + 0.0072, -0.143], [-0.162, FLOOR + 0.0072, -0.151], [-0.122, FLOOR + 0.0072, -0.150], [-0.1115, FLOOR + 0.0072, -0.139], [-0.122, FLOOR + 0.0072, -0.128], [-0.170, FLOOR + 0.0072, -0.1215], [-0.244, FLOOR + 0.0072, -0.110]], 0.0066, 0.0050, 0.0015));
  grommet(k, [X0, FLOOR + 0.0085, -0.122], X, 0.0066); wire(k, M.coil, [[-0.240, FLOOR + 0.0072, -0.1105], [-0.251, FLOOR + 0.0085, -0.112], [-0.254, -0.214, -0.128], [-0.252, -0.1985, -0.1495], [-0.2505, -0.1875, -0.158]], 0.0022, 22);
  k.add(M.ring, turned([[0.0151, 0], [0.0168, 0], [0.0168, 0.0052], [0.0151, 0.0052]], 24), stand([-0.2535, y, dz], X)); k.add(M.ring, slab(0.009, 0.007, 0.009, 0.002), [-0.2515, -0.1905, -0.1585]);
  // sealant blobs on the sill (2701, 3063)
  for (const [x, s] of [[-0.076, 1], [0.063, 1.12]]) { const g = new THREE.SphereGeometry(1, 16, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const f = 0.92 + 0.13 * Math.sin(P.getX(i) * 3.2 + s * 3) + 0.10 * Math.sin(P.getZ(i) * 4 + P.getY(i) * 3 + s); P.setXYZ(i, P.getX(i) * 0.0095 * s * f, P.getY(i) * 0.0062 * f, P.getZ(i) * 0.0068 * f); } g.computeVertexNormals(); k.add(M.putty, g, [x, -0.1925, -0.0185]); }
  const lines = k.build(B, 'waterLines');
  // print along the blue pipes (2701)
  const ink = print(0.13, 0.006, (g, w, h) => { g.fillStyle = 'rgba(14,30,58,0.62)'; g.font = `${h * 0.72}px Arial, sans-serif`; g.fillText('1/2" CTS SDR-9  POTABLE  NSF-pw  1386', w * 0.01, h * 0.76, w * 0.98); }, { clear: true, px: 6000 });
  put(B, skin(PEX + 0.0002, 0.75, 1.5, 0.082), ink, new THREE.Matrix4().makeTranslation(0.0, y, z), 'pexPrint'); put(B, skin(PEX + 0.0002, 0.85, 1.6, 0.13), ink, new THREE.Matrix4().makeTranslation(bx, py, -0.18).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), 'pexPrint');
  return { H, lines };
}
const LEGX = 0.0375;

// ---------------------------------------------------------------------------
// SHURflo 4008 on its wood block: motor with label, cast bracket, pump head with ports front and back, rubber feet.
function pump(B) {
  const P = new THREE.Group(), k = new Kit(), f = new Kit(), my = -0.150, mz = -0.350, R = 0.0335, top = -0.2135; B.add(P);
  f.add(M.wood, slab(0.152, top - FLOOR, 0.145, 0.0015, 0.0012), [0.125, FLOOR, -0.3555]); screw(f, [0.0575, top, -0.299], Y, 0.0034); screw(f, [0.1575, top, -0.2985], Y, 0.0034);
  const feet = [[0.079, -0.307], [0.152, -0.308], [0.079, -0.393], [0.152, -0.392]];
  for (const [x, z] of feet) f.add(M.rubber, turned([[0.0128, 0], [0.0128, 0.0005], [0.0118, 0.004], [0.0118, 0.0185], [0.0128, 0.0195], [0.0128, 0.0195], [0.0128, 0.0215], [0.0120, 0.0222], [0.0120, 0.0222], [0, 0.0222]], 26), [x, top, z]);
  f.build(B, 'pumpBase');
  for (const [x, z] of feet) { screw(k, [x, top + 0.0222, z], Y, 0.0036); const s = z > mz ? 1 : -1, a = [x, top + 0.0235, z], leg = new THREE.Shape(); leg.moveTo(0, 0.0015); leg.lineTo(-0.012, 0.0015); leg.lineTo(-0.028, 0.024); leg.lineTo(-0.024, 0.027); leg.lineTo(-0.0095, 0.0045); leg.lineTo(0, 0.0045); leg.closePath();
    const g = new THREE.ExtrudeGeometry(leg, { depth: 0.018, bevelEnabled: false }); g.translate(0, -0.0015, -0.009); g.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); k.add(M.absDull, g, a); }   // straps from the feet up to the motor
  k.add(M.motor, turned([[R - 0.002, 0], [R, 0.001], [R, 0.001], [R, 0.079], [R, 0.079], [R + 0.0012, 0.0795], [R + 0.0012, 0.0825]], 44), stand([0.064, my, mz], X));
  k.add(M.absDull, turned([[0, -0.019], [0.006, -0.019], [0.011, -0.0165], [0.0135, -0.011], [0.0135, -0.011], [0.0135, -0.005], [0.0135, -0.005], [R - 0.004, -0.004], [R - 0.0012, 0.0005]], 40), stand([0.064, my, mz], X));   // end bell with its bearing cap
  for (const [y, z] of [[0.0145, 0.018], [-0.014, 0.019]]) { k.add(M.zinc, slab(0.007, 0.006, 0.0085, 0.001, 0.0005), [0.0605, my + y - 0.003, mz + z]); }
  { // cast bracket: from the motor's round end to the square flange (2701)
    const n = 48, at = (h, hz, r, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = r || Math.min(h / Math.max(Math.abs(s), 1e-3), hz / Math.max(Math.abs(c), 1e-3), Math.hypot(h, hz) * 0.93); return [my + s * q, mz + c * q]; };
    const pos = [], nor = [], strip = (A, x0, B2, x1, N) => { for (let i = 0; i < n; i++) { const p = [A(i), A(i + 1), B2(i), B2(i + 1)], N4 = N ? [N, N, N, N] : [i, i + 1, i, i + 1].map((k) => { const a = k / n * Math.PI * 2; return [0, Math.sin(a), Math.cos(a)]; }); for (const [q, x] of [[0, x0], [2, x1], [1, x0], [1, x0], [2, x1], [3, x1]]) { pos.push(x, ...p[q]); nor.push(...N4[q]); } } };
    const C1 = (i) => at(0, 0, R + 0.0012, i), C2 = (i) => at(0, 0, R + 0.0030, i), Q1 = (i) => at(0.052, 0.050, 0, i); strip(C1, 0.1445, C2, 0.1475); strip(C2, 0.1475, C2, 0.1660); strip(C2, 0.1660, Q1, 0.1660, [-1, 0, 0]); strip(Q1, 0.1660, Q1, 0.1775);      // collar round the motor, the flat square flange, its edge
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); k.add(M.alu, g);
    for (const a of [0.72, 2.42, 3.86, 5.56]) k.add(M.zinc, rod(0.0042, 0.010, 6), stand([0.1575, my + Math.sin(a) * 0.052, mz + Math.cos(a) * 0.050], X)); }
  const side = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), block = (h, w, d, r, x, y, z) => k.add(M.absDull, slab(h, w, d, r, 0.0015), new THREE.Matrix4().makeTranslation(x, y, z).multiply(side));
  block(0.088, 0.010, 0.084, 0.012, 0.1775, my, mz); block(0.082, 0.034, 0.078, 0.014, 0.1870, my + 0.002, mz); block(0.060, 0.013, 0.058, 0.010, 0.2205, my + 0.002, mz);                            // valve plate, upper housing, cover
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) { k.add(M.zinc, turned([[0.0050, 0], [0.0050, 0.0035], [0.0044, 0.0042], [0, 0.0042]], 14), stand([0.2205, my + sy * 0.034, mz + sz * 0.032], X)); }
  for (const s of [1, -1]) { k.add(M.absDull, rod(0.0125, 0.012, 22), stand([0.215, -0.1295, mz + s * 0.035], [0, 0, s])); k.add(M.absDull, rod(0.0085, 0.020, 18), stand([0.215, -0.1295, mz + s * 0.040], [0, 0, s])); }          // ports
  block(0.030, 0.012, 0.024, 0.003, 0.2325, my - 0.022, mz + 0.006); for (const z of [-0.006, 0.006]) k.add(M.brass, slab(0.0045, 0.001, 0.0075, 0.0006, 0.0002), new THREE.Matrix4().makeTranslation(0.2465, my - 0.022, mz + 0.006 + z));   // pressure switch
  const label = print(0.064, 0.076, (g, W, H) => { // drawn upright: the lines run round the motor, stacked from its end cap to the bracket
    g.fillStyle = '#d3d6da'; g.fillRect(0, 0, W, H); g.fillStyle = '#16171a'; const T = (t, x, y, s, b = '') => { g.font = `${b} ${s * H}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, x * W, y * H); };
    g.save(); g.translate(W * 0.52, H * 0.115); g.rotate(Math.PI / 4); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2 === 0 || i === 1) g.fillRect((i - 1.5) * W * 0.030, (j - 1.5) * W * 0.030, W * 0.024, W * 0.024); } g.restore(); T('PENTAIR', 0.62, 0.150, 0.095, 'bold'); T('SHURFLO', 0.52, 0.300, 0.072);
    g.lineWidth = W * 0.020; g.strokeStyle = '#16171a'; g.beginPath(); g.arc(W * 0.155, H * 0.150, W * 0.098, Math.PI * 0.18, Math.PI * 1.82); g.stroke(); g.textAlign = 'center'; T('SA', 0.165, 0.182, 0.088, 'bold'); g.textAlign = 'left';
    T('SER#', 0.03, 0.300, 0.050); [['Model Number: 4008-101', 0.060, 'bold'], ['Voltage: 12 VDC AMPS:7.5', 0.056, 'bold'], ['Switch off Pressure:55 PSI 3.7 BAR', 0.052, 'bold'], ['Flow: 3 GPM 11.3 LPM', 0.056, 'bold'], ['Motor: 11-302-00 CSA ENCL', 0.056, 'bold'], ['Required: Slow Blow Fuse Rated 10A', 0.049, 'bold'], ['AUTOMATIC/AUTOMATIQUE', 0.040], ['DO NOT PUMP FLAMMABLE LIQUIDS', 0.034], ['NO BOMBEE LIQUIDOS INFLAMMABLES', 0.034], ['NE POMPER PAS DES LIQUIDES INFLAMMABLES', 0.034], ['(800) 854-3218  WWW.SHURFLO.COM', 0.050], ['MFG DATE:   Made in Mexico', 0.046]]
      .reduce((y, [t, s, b]) => { y += s * 1.06 + 0.004; g.font = `${b || ''} ${s * H}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, W * 0.03, y * H, W * 0.95); return y; }, 0.315);
    const r = rng(3); for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(40,42,46,${0.2 + r() * 0.4})`; const s = 0.6 + r() * 2.2; g.fillRect(r() * W, r() * H, s, s); }
  }, { px: 9000, rough: 0.36 });
  const parts = k.build(P, 'pumpMotor'); parts.push(put(P, skin(R + 0.0004, 0.16, 0.16 + 0.076 / R * 0.95, 0.064, { up: true, n: 26 }), label, new THREE.Matrix4().makeTranslation(0.0745, my, mz), 'pumpLabel'));
  // wires: the red one loops out of the end cap, back under the motor and on to the pressure switch; black goes to the loom behind the drain (3063, 2701)
  const w = new Kit();
  wire(w, M.wRed, [[0.058, my + 0.013, mz + 0.022], [0.045, my + 0.016, mz + 0.030], [0.026, my + 0.010, mz + 0.034], [0.018, my - 0.008, mz + 0.032], [0.028, my - 0.026, mz + 0.028], [0.050, my - 0.034, mz + 0.022], [0.085, my - 0.0385, mz + 0.008], [0.120, my - 0.0415, mz + 0.014], [0.150, my - 0.050, mz + 0.030], [0.172, my - 0.0555, mz + 0.036], [0.200, my - 0.054, mz + 0.036], [0.236, my - 0.042, mz + 0.026], [0.2475, my - 0.022, mz + 0.012]], 0.0018, 70);
  wire(w, M.wBlack, [[0.058, my - 0.014, mz + 0.022], [0.046, my - 0.022, mz + 0.030], [0.036, my - 0.045, mz + 0.026], [0.036, -0.222, mz + 0.012], [0.020, -0.229, mz - 0.010], [0.000, -0.226, mz - 0.022]], 0.0015, 40);
  wire(w, M.wBlue, [[0.2475, my - 0.022, mz], [0.246, my - 0.040, mz + 0.004], [0.232, -0.205, mz + 0.026], [0.2065, -0.226, mz + 0.040]], 0.0019, 24); w.add(M.wBlue, rod(0.0032, 0.017, 12), stand([0.209, -0.2245, mz + 0.0385], [-1, -0.28, 0.25]));   // blue crimp connector
  wire(w, M.wBlack, [[0.195, -0.229, mz + 0.042], [0.150, FLOOR + 0.002, mz + 0.074], [0.060, FLOOR + 0.002, mz + 0.072], [0.020, FLOOR + 0.003, mz + 0.020], [0.000, -0.228, mz - 0.016]], 0.0015, 40);
  // ribbed loom from the back wall down behind the drain
  w.add(M.rubber, ribbedHose([[-0.100, -0.060, BACK - 0.004], [-0.094, -0.062, -0.500], [-0.072, -0.085, -0.420], [-0.052, -0.130, -0.372], [-0.030, -0.205, -0.366], [0.004, -0.2245, -0.371]], 0.0105, 0.0058, 0.0024, 10)); grommet(w, [-0.100, -0.060, BACK], Z, 0.0105);
  w.build(B, 'pumpWires');
  return { P, parts };
}

// ---------------------------------------------------------------------------
// The owner's sensor node AB01-7 (2701 at full resolution): half-size solder breadboard with power rails, LILYGO ESP32 board
// on header strips, purple sensor breakout, stub antenna on an SMA lead, label strip.
function sensorNode(B) {
  const N = new THREE.Group(), k = new Kit(), W = 0.0508, L = 0.0813, t = 0.0016, y0 = 0.0052; N.position.set(0.064, FLOOR, -0.2185); N.rotation.y = -0.02; B.add(N);   // near edge toward the door
  k.add(M.absDull, slab(W, t, L, 0.0035, 0.0002), [0, y0, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(M.zinc, rod(0.0016, y0, 10), [x * 0.0215, 0, z * 0.0365]);   // solder ends and stand-offs under it
  const top = print(W, L, (g, w, h) => { const p = 2.54e-3 / W * w, q = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x - a / 2, y - b / 2, a, b); };
    g.fillStyle = '#0d0f10'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 30; r++) { const y = h * 0.045 + r * p; for (const s of [-1, 1]) { const x = (d) => w / 2 + s * d * p; q('#6b5a44', x(9.0), y, p * 0.62, p * 0.62); q('#0d0f10', x(9.0), y, p * 0.24, p * 0.24); q('#b9bab6', x(8.1), y, p * 0.78, p * 0.50); q('#9a9b98', x(6.55), y, p * 0.70, p * 0.46); for (let c = 1; c < 6; c++) { q('#4a3a22', x(c + 0.5), y, p * 0.58, p * 0.58); q('#0a0b0b', x(c + 0.5), y, p * 0.24, p * 0.24); } } }
    g.strokeStyle = '#d5d6d2'; g.lineWidth = p * 0.16; for (const y of [h * 0.982, h * 0.018]) { g.beginPath(); g.moveTo(w * 0.09, y - (y > h / 2 ? p * 0.6 : -p * 0.6)); g.lineTo(w * 0.12, y); g.lineTo(w * 0.88, y); g.lineTo(w * 0.91, y - (y > h / 2 ? p * 0.6 : -p * 0.6)); g.stroke(); }
    for (const x of [w * 0.045, w * 0.10, w * 0.90, w * 0.955]) { g.fillStyle = '#e2e2de'; g.beginPath(); g.arc(x, h * 0.955, p * 0.42, 0, 7); g.fill(); g.fillStyle = '#17181a'; g.fillRect(x - p * 0.2, h * 0.955 - p * 0.05, p * 0.4, p * 0.1); }
  }, { px: 16000, rough: 0.4 });
  const flat = (w, h, m, x, y, z, name) => put(N, new THREE.PlaneGeometry(w, h), m, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, y, z), name);
  const pcb = flat(W, L, top, 0, y0 + t + 0.0002, 0, 'ab01Board'), yb = y0 + t;
  // LILYGO board: two header strips, dark board, screened radio module with the maker's name, USB-C at the near end, two white buttons, RGB lamp
  const lx = -0.0010, lz = 0.0180, lw = 0.0232, ll = 0.0365, ly = yb + 0.0085;
  for (const s of [-1, 1]) k.add(M.abs, slab(0.0025, 0.0085, ll, 0.0003, 0.0003), [lx + s * 0.0108, yb, lz]); k.add(M.absDull, slab(lw + 0.0016, 0.0012, ll, 0.0012, 0.0002), [lx, ly, lz]);
  const t3 = flat(lw + 0.001, ll - 0.0006, print(lw + 0.001, ll - 0.0006, (g, w, h) => { const r = rng(12); g.fillStyle = '#101214'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 13; i++) for (const x of [0.035, 0.965]) { g.fillStyle = '#c3c2ba'; g.beginPath(); g.arc(w * x, h * (0.05 + i * 0.0715), w * 0.020, 0, 7); g.fill(); }
    g.fillStyle = '#ddd'; for (let i = 0; i < 46; i++) { g.fillStyle = ['#a9a9a4', '#6d6a60', '#d6d6d0', '#3a3c40'][i & 3]; g.fillRect(w * (0.14 + r() * 0.72), h * (0.56 + r() * 0.24), w * (0.02 + r() * 0.05), h * 0.016); } g.fillStyle = '#e6e6e0'; g.fillRect(w * 0.18, h * 0.013, w * 0.15, h * 0.028); g.fillRect(w * 0.42, h * 0.013, w * 0.2, h * 0.022); }, { px: 24000, rough: 0.45 }), lx, ly + 0.0014, lz, 'lilygoBoard');
  k.add(M.abs, slab(0.0172, 0.0026, 0.0145, 0.0006, 0.0003), [lx, ly + 0.0012, lz - 0.0088]); k.add(M.alu, slab(0.0172, 0.0028, 0.0010, 0.0002, 0.0001), [lx, ly + 0.0012, lz - 0.0011]);
  flat(0.0162, 0.0135, print(0.0162, 0.0135, (g, w, h) => { g.fillStyle = '#141617'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8b0a0'; g.save(); g.translate(w * 0.36, h * 0.93); g.rotate(-Math.PI / 2); g.font = `bold ${w * 0.24}px Arial`; g.fillText('LilyGO', 0, 0, h * 0.86); g.font = `${w * 0.1}px Arial`; g.fillText('ESP32-S3', h * 0.36, w * 0.19); g.fillText('2.4GHz WiFi BT', 0, w * 0.42); g.restore(); g.fillStyle = '#d8b660'; g.fillRect(w * 0.83, h * 0.16, w * 0.11, h * 0.10); }, { px: 26000, rough: 0.35 }), lx, ly + 0.0040, lz - 0.0088, 'lilygoShield');
  k.add(M.zinc, slab(0.0090, 0.0033, 0.0074, 0.0012, 0.0005), [lx, ly + 0.0012, lz + ll / 2 - 0.0032]); k.add(M.abs, slab(0.0068, 0.0017, 0.0006, 0.0003, 0.0001), [lx, ly + 0.0020, lz + ll / 2 + 0.0005]);
  for (const s of [-1, 1]) k.add(M.white, slab(0.0028, 0.0026, 0.0056, 0.0006, 0.0003), [lx + s * 0.0104, ly + 0.0012, lz + 0.0135]);
  k.add(M.white, slab(0.0050, 0.0018, 0.0050, 0.0005, 0.0003), [lx, ly + 0.0012, lz + 0.0068]);
  // purple breakout (12 mm) standing on its pins, with its chip and hole pair
  k.add(M.white, slab(0.0126, 0.0009, 0.0126, 0.0003, 0.0001), [0.0150, yb + 0.0062, -0.0135]);
  const sen = flat(0.0124, 0.0124, print(0.0124, 0.0124, (g, w, h) => { g.fillStyle = '#4a2a78'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6d2dc'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * 0.13, h * (0.10 + i * 0.16), w * 0.035, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) g.fillRect(w * 0.31, h * (0.30 + i * 0.12), w * 0.16, h * 0.05); g.fillRect(w * 0.56, h * 0.50, w * 0.20, h * 0.13); g.fillStyle = '#141018'; for (const y of [0.16, 0.82]) { g.beginPath(); g.arc(w * 0.80, h * y, w * 0.085, 0, 7); g.fill(); } }, { px: 26000 }), 0.0150, yb + 0.0073, -0.0135, 'sensorBreakout');
  for (let i = 0; i < 6; i++) k.add(M.zinc, new THREE.BoxGeometry(0.0006, 0.0062, 0.0006), [0.0104, yb + 0.0031, -0.0185 + i * 0.002]);
  // label strip, antenna (black stub, yellow washer, gold plug) lying across the far end with its thin lead
  k.add(M.white, slab(0.0310, 0.0007, 0.0078, 0.0004, 0.0002), [-0.0055, yb + 0.0060, -0.0248]); k.add(M.absDull, slab(0.029, 0.0060, 0.0050, 0.0004), [-0.0055, yb, -0.0248]);
  const tag = flat(0.0306, 0.0075, print(0.0306, 0.0075, (g, w, h) => { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, w, h); g.fillStyle = '#26282b'; g.textAlign = 'center'; g.font = `${h * 0.74}px Arial, sans-serif`; g.fillText('AB01-7', w / 2, h * 0.78, w * 0.86); }, { px: 24000 }), -0.0055, yb + 0.0069, -0.0248, 'ab01Label');
  const ay = yb + 0.0042, az = -0.0365; k.add(M.absDull, rod(0.0026, 0.0325, 14), stand([0.0005, ay, az], NX)); k.add(M.wYellow, rod(0.0046, 0.0022, 20), stand([0.0004, ay, az], X)); k.add(M.brass, rod(0.0036, 0.0042, 6), stand([0.0026, ay, az], X)); k.add(M.brass, turned([[0.0030, 0], [0.0032, 0.001], [0.0026, 0.002], [0.0032, 0.003], [0.0026, 0.004], [0.0031, 0.005], [0.0018, 0.0066], [0.0018, 0.0084], [0, 0.0084]], 14), stand([0.0068, ay, az], X));
  wire(k, M.wBlack, [[0.0150, ay, az], [0.0250, ay, az - 0.0006], [0.0330, ay - 0.002, az + 0.0060], [0.0290, ay - 0.001, az + 0.0125], [0.0170, yb + 0.0085, az + 0.0160], [0.0075, ly + 0.0060, lz - 0.0220], [0.0055, ly + 0.0042, lz - 0.0135]], 0.0007, 40);
  wire(k, M.wYellow, [[0.0158, yb + 0.0050, -0.0070], [0.0160, yb + 0.0056, 0.0000], [0.0164, yb + 0.0044, 0.0080], [0.0166, yb, 0.0110]], 0.0010, 18); wire(k, M.wBlue, [[0.0135, yb + 0.0050, -0.0070], [0.0136, yb + 0.0050, 0.0010], [0.0142, yb + 0.0030, 0.0090], [0.0143, yb, 0.0105]], 0.0010, 18);
  wire(k, M.wRed, [[0.0165, yb, 0.0255], [0.0185, yb + 0.0032, 0.0252], [0.0225, yb + 0.0030, 0.0250], [0.0243, yb, 0.0250]], 0.0009, 14); wire(k, M.wBlack, [[0.0165, yb, 0.0215], [0.0195, yb + 0.0040, 0.0205], [0.0225, yb, 0.0220]], 0.0009, 14); wire(k, M.wRed, [[0.0236, yb, -0.0130], [0.0222, yb + 0.0050, -0.0130], [0.0205, yb + 0.0064, -0.0130]], 0.0008, 10);
  // it runs on a battery of its own (user): the red and black lead only curl round the near edge and back under the board, where the battery lies. No wire leaves it
  for (const [m, d] of [[M.wRed, 0], [M.wBlack, 0.0036]]) wire(k, m, [[-0.0040 + d, y0 - 0.0006, 0.0330], [-0.0012 + d, 0.0030, 0.0415], [0.0046 + d, 0.0018, 0.0448 + d * 0.6], [0.0086 + d * 0.5, 0.0016, 0.0405], [0.0070 + d * 0.5, 0.0020, 0.0320]], 0.0009, 26);
  const parts = k.build(N, 'ab01Parts');
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xd8dcea, emissive: 0x2a62ff, emissiveIntensity: 0, roughness: 0.35 }); markDynamic(ledMat);
  const led = put(N, slab(0.0036, 0.0005, 0.0036, 0.0016, 0.0001), ledMat, new THREE.Matrix4().makeTranslation(lx, ly + 0.0030, lz + 0.0068), 'ab01Led');
  return { targets: [pcb, t3, sen, tag, led, ...parts], ledMat };
}

// ---------------------------------------------------------------------------
// The light on the rear wall (3064): oval, ribbed white lens toward the back, push button on the end nearest the door.
function bayLamp(B) {
  const F = new THREE.Group(), O = ovalLight(), white = new THREE.MeshStandardMaterial({ color: 0xd9d8d2, roughness: 0.42 }); F.position.set(X1 - 0.0002, -0.038, -0.232); F.rotation.y = -Math.PI / 2; B.add(F);
  const base = put(F, mergeGeometries([O.base, O.skirt].map((g) => { const q = g.toNonIndexed(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; })), white, null, 'bayLightBase');
  const button = put(F, O.button, white, new THREE.Matrix4().makeTranslation(...O.buttonAt), 'bayLightButton'), lens = put(F, O.lens, white, null, 'bayLightLens'); lens.castShadow = false; markDynamic(button);
  const draw = (W, H, f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, ribs = (g, a, b) => { for (let y = 0; y < 256; y += 8) { g.fillStyle = a; g.fillRect(0, y, 512, 3); g.fillStyle = b; g.fillRect(0, y + 4, 512, 3); } };
  const glow = draw(512, 256, (g) => { g.fillStyle = '#565d5c'; g.fillRect(0, 0, 512, 256); const q = g.createRadialGradient(140, 122, 26, 140, 122, 210); q.addColorStop(0, '#a4aeae'); q.addColorStop(0.35, '#7f8988'); q.addColorStop(1, 'rgba(86,93,92,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); ribs(g, 'rgba(40,48,48,0.06)', 'rgba(200,210,210,0.05)');
    for (let i = 0; i < 11; i++) { g.fillStyle = 'rgba(255,255,255,0.32)'; g.beginPath(); g.roundRect(96 + i * 1.9, 66 + i * 2.1, 88 - i * 3.8, 112 - i * 4.2, 22 - i); g.fill(); } });      // the square field of its diodes burns out white (3064)
  const fx = createLight({ id: 'ext.plumbingBayLight', label: 'Plumbing bay light', group: 'Lights', parent: B, position: [X1 - 0.05, -0.036, -0.246], target: [-0.02, -0.150, -0.205], kind: 'spot', angle: 1.36, penumbra: 0.95, color: 0xe9f1ff, intensity: LAMP, distance: 1.25, lenses: [lens], lensColor: 0xe9f1ff, lensGlow: 7.5, clickTargets: [lens, base, button] });
  fx.lensMat.emissiveMap = glow; fx.lensMat.map = draw(512, 256, (g) => { g.fillStyle = '#dfe1df'; g.fillRect(0, 0, 512, 256); ribs(g, 'rgba(90,96,100,0.10)', 'rgba(255,255,255,0.16)'); }); fx.lensMat.roughness = 0.22;
  fx.lensMat = lens.material = boxMat(fx.lensMat); fx.set(false);
  const inn = O.buttonAt[2]; let was = -1; return { fx, press: (hb) => { const k = fx.on ? fx.dim : 0; if (k === was) return; was = k; button.position.z = inn - (fx.on ? 0.0022 : 0); boxFill(hb, FILL[0] * k, FILL[1] * k, FILL[2] * k); } };
}
const LAMP = 0.16, FILL = [0.20, 0.215, 0.235];   // the lamp itself; what the bay's walls, the white fittings and the door throw back

// ---------------------------------------------------------------------------
export function plumbing(app, group) {
  const s = OC.plumbing, hw = (s.x[1] - s.x[0]) / 2, hh = (s.y[1] - s.y[0]) / 2;
  let lamp = null, blackV = null, greyV = null;
  const H = buildHatch(app, group, s, { id: 'plumbing', label: 'Plumbing / valve bay', hinge: 'left', depth: -BACK * G, r: 0.074, ledge: 0.034, flangeGrow: 0.044, openAngle: 2.2, bounce: 0.8, ownGloss: true,   // 3063, 3064: swings well past square; a wide landing, then the rubber
    box: { x0: X0 * G, x1: X1 * G, y0: FLOOR * G, y1: TOP * G }, latches: [{ x: hw - 0.064, y: 0.087, tee: true, turn: 1.45 }, { x: hw - 0.064, y: -0.120 }],
    beforeToggle: (act) => { if (act.target > 0.5 && blackV?.target > 0.5) { flash('The black tank valve is pulled out: push it closed first'); return false; } },
    onMove: (t) => { lamp?.fx.setDim(t > 0.01 ? 1 : 0); } });                 // shut, the lamp stays as it was switched, but no light may leave the bay
  { // sticker on the back of the door, near the hinge (3064)
    const st = labelPlane(0.108, 0.040, (g, W, Hh) => { g.fillStyle = '#8b8c8a'; g.beginPath(); g.roundRect(0, 0, W, Hh, Hh * 0.10); g.fill(); g.fillStyle = '#dedcd8'; g.beginPath(); g.roundRect(2, 2, W - 4, Hh - 4, Hh * 0.095); g.fill(); g.fillStyle = '#2b1a0c'; g.fillRect(W * 0.055, Hh * 0.105, W * 0.905, Hh * 0.35); g.fillStyle = '#cf7a22'; g.fillRect(W * 0.058, Hh * 0.114, W * 0.899, Hh * 0.332);
      g.fillStyle = '#17181a'; g.textAlign = 'center'; const line = (t, x, y, w, h) => { g.font = `bold ${Hh * h / 0.72}px Arial, sans-serif`; g.save(); g.translate(W * x, Hh * y); g.scale(W * w / g.measureText(t).width, 1); g.fillText(t, 0, 0); g.restore(); };
      line('WARNING', 0.565, 0.385, 0.53, 0.205); g.beginPath(); g.moveTo(W * 0.205, Hh * 0.385); g.lineTo(W * 0.245, Hh * 0.175); g.lineTo(W * 0.285, Hh * 0.385); g.closePath(); g.fill(); g.fillStyle = '#cf7a22'; g.fillRect(W * 0.241, Hh * 0.245, W * 0.008, Hh * 0.075); g.fillRect(W * 0.241, Hh * 0.340, W * 0.008, Hh * 0.022); g.fillStyle = '#17181a'; line('DO NOT STORE COMBUSTIBLE', 0.525, 0.640, 0.880, 0.115); line('MATERIAL IN THIS AREA', 0.520, 0.840, 0.700, 0.115); }, { pxPerM: 3600 });
    st.rotation.y = Math.PI; st.position.set(-hw + 0.090, hh - 0.0460, -0.0111); H.back.add(st);      // right under the trim, letters and field as in 3064
  }
  { const st = labelPlane(0.0350, 0.0200, (g, W, Hh) => { g.fillStyle = '#b32a26'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#f0eeea'; g.textAlign = 'center'; g.font = `bold ${Hh * 0.38}px Arial, sans-serif`; g.fillText('NOT FOR', W / 2, Hh * 0.45, W * 0.86); g.fillText('STORAGE', W / 2, Hh * 0.84, W * 0.90); }, { pxPerM: 7000 }); st.position.set(-0.0130, hh - 0.0350, SHEET + 0.0002); H.door.add(st); }      // in the middle of its upper edge (3060)
  const B = new THREE.Group(); B.name = 'plumbingBay'; B.scale.setScalar(G); H.tub.add(B);
  const D = drain(B); tankAndWalls(B); const ctl = controller(B), wl = water(B), pu = pump(B), ab = sensorNode(B); lamp = bayLamp(B); lamp.fx.setDim(0);
  const pex5 = { front: ['plumbing.frontValve', 'PEX valve, front line'], riser: ['plumbing.riserValve', 'PEX valve under the capped riser'], hot: ['plumbing.hotValve', 'PEX valve, hot line (red)'], suction: ['plumbing.suctionValve', 'PEX valve, pump inlet (blue)'], drain: ['plumbing.drainValve', 'Low-point drain (blue)'] };
  const moving = [D.bh, D.gh, pu.P, ...Object.values(wl.H)];
  relight(B); markDynamic(moving, ab.ledMat, ctl.ledMat);

  const so = OPENINGS.utilities.sewerOutlet, sewer = sewerOutlet(group, [so.x, so.y, so.z]), outlet = sewer.outlet;   // straight under the 3" drain

  let hoseOn = false, tt = 0;
  const z0 = D.bh.position.z; blackV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { D.bh.position.z = z0 + t * 0.074; } });
  greyV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { D.gh.position.y = D.gh.userData.y + t * 0.046; } });
  const rush = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1100 }, { type: 'peaking', frequency: 300, Q: 0.8, gain: 5 }], gain: 0.5, object: outlet, zone: 'outside' });
  // the pump's rattle: brr-brr. Seven strokes a second, always from the start of a stroke, each a short burst of motor buzz (54 Hz and its overtones) and knocking plastic that dies away,
  // carried by the floor it is screwed to, so it is heard all through the camper (user)
  let hiss = 0, ran = false; const rattle = bufferLoop((t) => {
    const p = (t * 7) % 1, env = 0.16 + 0.84 * Math.min(1, p / 0.07) * Math.exp(-p * 2.6), w = 2 * Math.PI * 54 * t; hiss += (Math.random() * 2 - 1 - hiss) * 0.16;
    let b = 0; for (let k = 1; k <= 11; k++) b += Math.sin(w * k + k * k * 0.7) / Math.pow(k, 0.72) * (k % 2 ? 1 : 0.75);
    return Math.tanh((b * 0.36 + hiss * 1.9 + Math.sin(2 * Math.PI * 171 * t) * Math.exp(-p * 9) * 0.7) * env * 0.9) * 0.62; }, 1, { gain: 0.95, object: pu.P, zone: 'any', refDistance: 2.4, rolloff: 0.9 });
  app.onUpdate((dt) => {
    tt += dt;
    const flowing = (blackV.target > 0.5 && sys.black > 0.05) || (greyV.target > 0.5 && sys.grey > 0.05), pr = sys.pumpRunning, on = has12V();
    if (blackV.target > 0.5) dumpTank('black', true, dt);
    if (greyV.target > 0.5) dumpTank('grey', true, dt);
    if (pr && !ran) rattle.restart(); ran = pr;
    rush.setLevel(flowing ? 1 : 0, 0.3); rattle.setLevel(pr ? 1 : 0, pr ? 0.018 : 0.045); if (pr) rattle.setRate(1.07 - 0.13 * sys.pressure);      // it labours as the pressure comes up
    pu.P.position.x = pr ? Math.sin(tt * 190) * 0.0008 : 0;                          // on its rubber feet
    ab.ledMat.emissiveIntensity = (tt % 2) < 0.12 ? 3 : 0; ctl.ledMat.emissiveIntensity = on ? 1.6 : 0; lamp.press(H.hb);
  });
  const needHose = () => (hoseOn ? true : 'Remove the sewer cap and connect the hose first (sewer outlet, rear driver corner)');
  const dump = (id, label, key, name, V, targets) => registerInteractable(targets, {
    id, label, group: 'Water',
    action: () => { playSfx('thunk', outlet, { zone: 'outside', volume: 0.5 }); V.toggle(); },
    state: () => `${V.target > 0.5 ? 'OPEN' : 'Closed'} · ${name} ${sys[key].toFixed(1)} gal`,
    verb: () => (V.target > 0.5 ? 'Push closed' : 'Pull to dump'),
    enabled: () => (V.target > 0.5 ? true : needHose()),
  });
  dump('plumbing.blackValve', 'Black tank dump valve (3")', 'black', 'black', blackV, [...D.bh.userData.parts, ...D.body]);
  dump('plumbing.greyValve', 'Grey tank dump valve', 'grey', 'grey', greyV, [...D.gh.userData.parts, D.gBody]);
  registerInteractable(sewer.targets, {
    id: 'plumbing.sewer', label: 'Sewer outlet', group: 'Water',
    action: () => {
      if (blackV.target > 0.5 || greyV.target > 0.5) { flash('Close both dump valves first!'); return; }
      hoseOn = !hoseOn; sewer.set(hoseOn); playSfx('click', outlet, { zone: 'outside' });
    },
    state: () => (hoseOn ? 'Hose connected' : 'Capped'), verb: () => (hoseOn ? 'Disconnect hose, cap it' : 'Uncap & connect sewer hose'),
  });
  registerInteractable(pu.parts, {
    id: 'plumbing.pump', label: 'Water pump (SHURflo)', group: 'Water',
    action: () => flash(sys.pumpOn ? (sys.pumpRunning ? 'Pump running — a tap is open' : 'Pump is on and holding pressure') : 'Pump is off — switch it on at the monitor panel inside'),
    state: () => (sys.pumpOn ? (sys.pumpRunning ? 'Running' : 'Pressurized') : 'Off'), verb: () => 'Inspect',
  });
  registerInteractable(ab.targets, {
    id: 'plumbing.ab017', label: 'AB01-7 board (yours)', group: 'Water',
    action: () => flash('AB01-7: custom board — heartbeat LED blinking'), state: () => 'On its own battery', verb: () => 'Inspect',
  });
  // the quarter-turn valves on the water lines: handle along the pipe = open; the drain is shut
  for (const [key, [id, label]] of Object.entries(pex5)) {
    const h = wl.H[key], V = new Actuator({ duration: 0.35, value: key === 'drain' ? 0 : 1, ease: ease.inOut, apply: (t) => { h.rotation.y = (1 - t) * Math.PI / 2; } });
    registerInteractable(h.userData.parts, { id, label, group: 'Water', action: () => { playSfx('click', h, { zone: 'outside', volume: 0.6 }); V.toggle(); }, state: () => (V.target > 0.5 ? 'Open' : 'Closed'), verb: () => (V.target > 0.5 ? 'Turn shut' : 'Turn open') });
  }
  return H;
}
