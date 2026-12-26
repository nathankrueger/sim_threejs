// The plumbing bay's fixed fittings (plumbing-bay.js, where the photos are named): drain with its slide valves, tank and walls, jack controller, water lines. x toward the rear, y up from the middle of the
// door, z out of the opening.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { markDynamic } from './merge.js';
import { Kit, M, stand, route, pipe, turned, rod, slab, skin, PEX, nut, pex, crimp, fitting, ballValve, tHandle, stud, screw, grommet, wire, ribbedHose, sealant } from './plumbing-parts.js';
import { X0, X1, FLOOR, TOP, BACK, X, NX, Y, NY, Z, NZ, SX, SZ, print, put, face, emboss, waves, LEGX } from './bay-room.js';

// ---------------------------------------------------------------------------
// Drain: tank outlet, 3" stack through the floor, slide valve; the grey tank's 1 1/2" line joins it below the valve.
export function drain(B) {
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
export function tankAndWalls(B, T) {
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
export function controller(B) {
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
export function water(B) {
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
