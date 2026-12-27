// Fittings on the camper's rear wall: ladder, grab handle, licence lamp with its stamped bracket. Every size was read from 5813, 5911, 3059 and
// 8330 through their solved cameras (scripts/match.mjs), about 5 mm uncertain. `u` = metres outward from a wall or an axis (world -x).
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { toCreasedNormals } from '../../core/geomfast.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { labelPlane } from './util.js';
import { rearOut } from './contour.js';
import { markDynamic } from './merge.js';

const C = CAMPER, V = (x, y, z) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y);

/** Pipe along points lying in one plane (normal N): a ring only where it bends, so straight pieces cost next to nothing. r: its radius, or one for each point */
export function pipe(P, radius, N, { seg = 14, caps = false } = {}) {
  const pos = [], nor = [], idx = [], t = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), B = V(0, 0, 0), n = V(0, 0, 0);
  P.forEach((p, i) => { const r = radius[i] ?? radius; a.copy(p).sub(P[Math.max(0, i - 1)]).normalize(); b.copy(P[Math.min(P.length - 1, i + 1)]).sub(p).normalize(); t.copy(a).add(b).normalize(); B.crossVectors(t, N).normalize(); const k = 1 / Math.max(0.5, i && i < P.length - 1 ? t.dot(a) : 1);
    for (let j = 0; j <= seg; j++) { const w = j / seg * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); n.copy(N).multiplyScalar(c).addScaledVector(B, s); nor.push(n.x, n.y, n.z); pos.push(p.x + r * (N.x * c + B.x * s * k), p.y + r * (N.y * c + B.y * s * k), p.z + r * (N.z * c + B.z * s * k)); } });
  const M = seg + 1; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < seg; j++) { const q = i * M + j; idx.push(q, q + 1, q + M, q + 1, q + M + 1, q + M); }
  if (caps) for (const [i, f] of [[0, 1], [P.length - 1, -1]]) { const c = pos.length / 3, d = P[i ? i - 1 : 1].clone().sub(P[i]).normalize().negate(); for (let j = 0; j <= seg; j++) { const q = (i * M + j) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); nor.push(d.x, d.y, d.z); } for (let j = 1; j < seg - 1; j++) f > 0 ? idx.push(c, c + j + 1, c + j) : idx.push(c, c + j, c + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** Corners of a flat path, each rounded by its own radius r (third number) with n steps. */
export function rounded(pts, to3, n = 6) {
  const out = []; pts.forEach((q, i) => { if (!q[2] || !i || i === pts.length - 1) { out.push(to3(q[0], q[1])); return; }
    const p = V2(q[0], q[1]), a = V2(...pts[i - 1]).sub(p).normalize(), b = V2(...pts[i + 1]).sub(p).normalize(), half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2, d = q[2] / Math.tan(half), c = p.clone().add(a.clone().add(b).normalize().multiplyScalar(q[2] / Math.sin(half))), A = p.clone().addScaledVector(a, d), Q = p.clone().addScaledVector(b, d);
    const a0 = Math.atan2(A.y - c.y, A.x - c.x), da = ((Math.atan2(Q.y - c.y, Q.x - c.x) - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI; for (let k = 0; k <= n; k++) out.push(to3(c.x + q[2] * Math.cos(a0 + da * k / n), c.y + q[2] * Math.sin(a0 + da * k / n))); });
  return out;
}
/** Dome-headed bolt on a washer, looking along +x before it is turned. */
export const boltGeo = (r, h, seg = 12) => new THREE.LatheGeometry([[0, h], [r * 0.30, h * 0.96], [r * 0.58, h * 0.66], [r * 0.64, h * 0.30], [r, h * 0.26], [r, 0]].map(([a, b]) => V2(a, b)).reverse(), seg).rotateZ(-Math.PI / 2);

// ---------------------------------------------------------------------------
/** The end of a stand-off at the ladder's rail (radius R, upright, middle at xr), from the tube's end x1: hollowed out to lie round the rail like a C */
function saddle(x1, xr, R) {
  const N = 40, K = 8, pos = [], idx = [], rail = (z) => Math.sqrt(Math.max(0, (R + 0.0003) ** 2 - z * z)), put = (r, a, x) => pos.push(x, r * Math.cos(a), r * Math.sin(a));
  for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, t = k / K, r = 0.0198 + 0.0014 * t * t * (3 - 2 * t), end = xr + Math.max(0.0025, rail(0.0212 * Math.sin(a))) - 0.0002; put(r, a, x1 + 0.0010 + (end - x1 - 0.0010) * t); }      // from the tube's end to the lips
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; put(0.0190, a, xr + rail(0.0190 * Math.sin(a)) - 0.0004); }      // and in to the rail
  for (let k = 0; k <= K; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return toCreasedNormals(g, 0.8);
}
export function buildLadder(root, deckY) {
  const g = new THREE.Group(); g.name = 'ladder'; root.add(g);
  const white = mat('powderWhite'), black = mat('rubberBlack'), steel = mat('steelGalv'), dark = new THREE.MeshStandardMaterial({ color: 0x50504d, metalness: 0.4, roughness: 0.5 });
  const xw = C.rearWallX - rearOut(-1), xr = xw - 0.130, R = 0.0195, Z = [-0.835, -0.531], yHoop = 3.088, bend = 0.082, Zn = V(0, 0, 1), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const STAND = [2.367, 1.729];
  const screws = (x, y, z, dy, dz) => { for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.003, 8).rotateZ(Math.PI / 2), dark, x, y + a * dy, z + b * dz); };
  for (const z of Z) {
    add(pipe(rounded([[xr, deckY], [xr, yHoop, bend], [xw, yHoop]], (x, y) => V(x, y, z), 9), R, Zn, { seg: 16 }), white);
    { const f = rbox(0.056, 0.0055, 0.050, white, { r: 0.002, seg: 1 }); f.position.set(xr, deckY + 0.0022, z); g.add(f); for (const [a, b] of [[-0.021, -0.018], [-0.021, 0.018], [0.021, 0.018]]) add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.003, 8), steel, xr + a, deckY + 0.006, z + b); }
    for (const y of [...STAND, yHoop]) {
      const pl = rbox(0.0045, 0.052, 0.064, white, { r: 0.002, seg: 1 }); pl.position.set(xw - 0.0022, y, z); g.add(pl); screws(xw - 0.0055, y, z, 0.0185, 0.0245);
      add(new THREE.CylinderGeometry(R + 0.0012, R + 0.0055, 0.010, 16, 1, true).rotateZ(Math.PI / 2), white, xw - 0.0090, y, z);      // weld collar on the plate
      if (y === yHoop) continue;
      const x1 = xr + R + 0.0165; add(pipe([V(x1, y, z), V(xw, y, z)], R, Zn, { seg: 16 }), white);
      // black saddle: closes the tube and holds the rail in a hollow like a C, its two lips reaching half round it (owner, 771); on the rail's other side the head of its bolt under a black cap
      add(saddle(x1, xr, R), black, 0, y, z);
      add(new THREE.SphereGeometry(0.0075, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).rotateZ(Math.PI / 2), black, xr - R + 0.0008, y, z);
    }
  }
  // treads: flat extrusions 5 cm deep and 1.2 cm high with a round nose, their ends in black caps that wrap the rail in a D (5911, 3059)
  const cap = (d) => { const s = new THREE.Shape(), e = 0.0305 * d; s.moveTo(-0.0175, e); s.lineTo(0.0385, e); s.lineTo(0.0385, 0); s.bezierCurveTo(0.0385, -0.0165 * d, 0.0260, -0.0275 * d, 0.0080, -0.0275 * d); s.bezierCurveTo(-0.0060, -0.0275 * d, -0.0175, -0.0215 * d, -0.0175, -0.0100 * d); s.closePath();
    const q = new THREE.ExtrudeGeometry(s, { depth: 0.0145, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0018, bevelOffset: -0.0018, bevelSegments: 1, curveSegments: 7 }); return q.translate(0, 0, -0.00725).rotateX(-Math.PI / 2).rotateY(Math.PI); };      // (u, toward the middle) → lying flat, u outward
  const zA = Z[0] + 0.0300, zB = Z[1] - 0.0300, h = 0.00625, sec = new THREE.Shape(); sec.moveTo(0.0160, -h); sec.lineTo(0.0160, h); sec.lineTo(-0.0325, h); sec.quadraticCurveTo(-0.0370, h, -0.0370, h - 0.0035); sec.lineTo(-0.0370, -h + 0.0035); sec.quadraticCurveTo(-0.0370, -h, -0.0325, -h); sec.closePath();
  const tread = new THREE.ExtrudeGeometry(sec, { depth: zB - zA, bevelEnabled: false, curveSegments: 3 });
  for (let i = 0; i < 6; i++) { const y = 1.294 + i * 0.3075; add(tread, white, xr, y, zA);
    Z.forEach((z, k) => { add(cap(k ? -1 : 1), black, xr, y, z); add(new THREE.CylinderGeometry(0.0046, 0.0046, 0.002, 10).rotateX(Math.PI / 2), dark, xr - 0.0085, y, z + (k ? 1 : -1) * 0.0272); }); }
  // maker's label on the right rail (5813): black border, two words and a dark block on white, a grey column of print. None of it can be read, so it stays lines
  const lab = labelPlane(0.0185, 0.0775, (c, W, H) => { c.fillStyle = '#f1f1ee'; c.fillRect(0, 0, W, H); c.strokeStyle = '#17181a'; c.lineWidth = W * 0.09; c.strokeRect(W * 0.06, W * 0.06, W * 0.88, H - W * 0.12);
    c.fillStyle = '#2a2b2d'; for (const [y0, y1] of [[0.12, 0.27], [0.32, 0.50]]) for (let y = y0; y < y1; y += 0.022) c.fillRect(W * (0.32 + 0.03 * Math.sin(y * 90)), H * y, W * 0.12, H * 0.015); c.fillRect(W * 0.12, H * 0.55, W * 0.36, H * 0.33); c.fillStyle = '#6b6c6e'; for (let y = 0.07; y < 0.94; y += 0.02) c.fillRect(W * 0.66, H * y, W * 0.20, H * 0.012); }, { pxPerM: 3000 });
  const half = 0.0185 / R / 2; lab.geometry.dispose(); lab.geometry = new THREE.CylinderGeometry(R + 0.0003, R + 0.0003, 0.0775, 8, 1, true, -Math.PI / 2 - half, half * 2); lab.position.set(xr, 2.041, Z[1]); g.add(lab);
}

// ---------------------------------------------------------------------------
/** Black grab handle beside the door: a bent tube with a foam grip. It turns about an upright bolt in each bracket: out, 31 cm proud of the wall; folded, flat across the first third of the door (user). */
export function buildGrabHandle(app, root) {
  const D = OPENINGS.entryDoor, zP = D.frameZ[0] - 0.057, xW = C.rearWallX, u0 = 0.050, yb = 1.4955, yt = 2.1310, reach = 0.315 - u0, blk = mat('plasticBlack'), steel = mat('steelGalv');
  const grab = markDynamic(new THREE.Group()); grab.position.set(xW - u0, 0, zP); root.add(grab);
  const bar = rounded([[0.018, yb], [-reach + 0.128, yb, 0.075], [-reach, yb + 0.165, 0.075], [-reach, yt - 0.165, 0.075], [-reach + 0.128, yt, 0.075], [0.018, yt]], (x, y) => V(x, y, 0), 7), RB = 0.0132;
  const gh = new THREE.Mesh(pipe(bar, RB, V(0, 0, 1), { caps: true }), blk); gh.castShadow = gh.receiveShadow = true; grab.add(gh);
  // the foam lies tight on the bar, along its bends as well, and its ends close down onto it: a straight tube left a gap beside the bar where that begins to bend (owner, 772)
  const way = [0]; for (let i = 1; i < bar.length; i++) way.push(way[i - 1] + bar[i].distanceTo(bar[i - 1])); const at = (d) => { let i = 1; while (i < bar.length - 1 && way[i] < d) i++; return bar[i - 1].clone().lerp(bar[i], (d - way[i - 1]) / (way[i] - way[i - 1])); }, mid = way.at(-1) / 2, L = 0.156;
  const ends = [[0, RB - 0.0004], [0.0004, 0.0176], [0.0012, 0.0192], [0.0030, 0.0205]], along = [...ends.map(([d, q]) => [mid - L + d, q]), ...way.filter((d) => Math.abs(d - mid) < L - 0.004).map((d) => [d, 0.0205]), ...ends.map(([d, q]) => [mid + L - d, q]).reverse()];
  const foam = new THREE.Mesh(toCreasedNormals(pipe(along.map(([d]) => at(d)), along.map(([, q]) => q), V(0, 0, 1), { seg: 20 }), 0.7), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.95 })); foam.castShadow = foam.receiveShadow = true; grab.add(foam);
  for (const y of [yb, yt]) { // cast bracket: a flange on the wall with two screws each side, a narrower block standing out from it, and the bolt through both ends of the tube (5911, 3059)
    const put = (o, x, yy, z) => { o.position.set(x, yy, zP + z); o.castShadow = o.receiveShadow = true; root.add(o); return o; }, top = y + 0.0075, H = 0.0755;
    put(rbox(0.0075, H, 0.0560, blk, { r: 0.002, seg: 1 }), xW - 0.0030, top - H / 2, 0);
    const s = new THREE.Shape([V2(-0.004, 0), V2(-0.004, H - 0.0015), V2(-0.022, H - 0.0015), V2(-0.030, H - 0.0205), V2(-0.063, H - 0.0205), V2(-0.066, H - 0.0235), V2(-0.066, 0)]);      // the tube lies in the notch at its top
    const block = new THREE.ExtrudeGeometry(s, { depth: 0.0290, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: -0.0015, bevelSegments: 1 }); put(new THREE.Mesh(block, blk), xW, top - H, -0.0145);
    for (const [a, b] of [[-1, -0.028], [1, -0.028], [-1, -0.060], [1, -0.060]]) put(new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).rotateZ(Math.PI / 2), steel), xW - 0.0068, top + b, a * 0.0215);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0050, 14), steel), xW - u0, y + 0.0155, 0);
  }
  const act = new Actuator({ duration: 0.7, ease: ease.inOut, value: 1, apply: (t) => { grab.rotation.y = (1 - t) * Math.PI / 2; }, onArrive: () => playSfx('click', grab, { zone: 'outside' }) });
  app.devices['rear.grabHandle'] = { folded: () => act.target < 0.5, unfold: () => act.open(), fold: () => act.close() };
  registerInteractable([gh, foam], {
    id: 'rear.grabHandle', label: 'Entry grab handle', group: 'Entry',
    action: () => act.toggle(), state: () => (act.target > 0.5 ? 'Out' : 'Folded flat over door edge'), verb: () => (act.target > 0.5 ? 'Fold flat' : 'Swing out'),
    enabled: () => (act.target < 0.5 || !app.devices['door.entry']?.isOpen?.() ? true : 'Close the entry door first'),
  });
  return act;
}

// ---------------------------------------------------------------------------
/** Licence lamp under the driver-side tail light: an oval base with a screw in each ear, a hooded head with a dark window; behind and under it the stamped bracket the plate hangs on (5813, 8489, 8330). */
export function buildLicenceLamp(root) {
  const xw = C.rearWallX - rearOut(-1), blk = mat('plasticBlack'), z0 = -0.7300, y0 = 1.1980, put = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const s = new THREE.Shape(); s.moveTo(-0.1080, 0); s.lineTo(-0.1080, 0.0240); s.lineTo(-0.0720, 0.0250); s.lineTo(-0.0400, 0.0440); s.lineTo(0.0400, 0.0440); s.lineTo(0.0720, 0.0250); s.lineTo(0.1080, 0.0240); s.lineTo(0.1080, 0);
  s.lineTo(0.0350, 0); s.lineTo(0.0350, 0.0150); s.absarc(0.0265, 0.0150, 0.0085, 0, Math.PI, false); s.lineTo(0.0180, 0.0115); s.absarc(0, 0.0165, 0.0165, -0.2, Math.PI + 0.2, true); s.lineTo(-0.0180, 0.0150); s.absarc(-0.0265, 0.0150, 0.0085, 0, Math.PI, false); s.lineTo(-0.0350, 0); s.closePath();
  put(new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelOffset: -0.0004, bevelSegments: 1, curveSegments: 7 }).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7c7f78, metalness: 0.35, roughness: 0.55 }), xw - 0.0004, 1.1330, -0.7330);
  const oval = (w, h, n = 28) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.8 * w, Math.sign(q) * Math.abs(q) ** 0.9 * h]; });
  const loft = (R) => { const pos = [], idx = [], n = R[0][0].length; R.forEach(([o, u, dy]) => o.forEach(([z, y]) => pos.push(-u, y + dy, z))); for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const last = (R.length - 1) * n; for (let i = 1; i < n - 1; i++) idx.push(last, last + i, last + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
  const soft = (g) => { g.computeVertexNormals(); return g; };
  put(soft(loft([[oval(0.0580, 0.0165), 0, 0], [oval(0.0575, 0.0160), 0.0050, 0], [oval(0.0545, 0.0135), 0.0085, 0]])), blk, xw, y0, z0);
  put(soft(loft([[oval(0.0385, 0.0160), 0.004, 0.0005], [oval(0.0365, 0.0158), 0.022, 0.0002], [oval(0.0335, 0.0145), 0.0330, -0.0008], [oval(0.0300, 0.0120), 0.0350, -0.0010]])), blk, xw, y0, z0);
  put(loft([[oval(0.0270, 0.0095), 0.0345, -0.0012], [oval(0.0265, 0.0092), 0.0353, -0.0012]]).toNonIndexed(), new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.18 }), xw, y0, z0).geometry.computeVertexNormals();
  for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.0034, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).rotateZ(Math.PI / 2), mat('steelGalv'), xw - 0.0083, y0, z0 + s * 0.0480);
}
