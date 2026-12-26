// The fold-up entry steps on the rear deck. Measured from photos 1370, 5813, 5911, 3057, 3059 (down) and 8489, 5683, 2824,
// 5546 (folded): cameras solved against the door frame and side windows, the same outline fits all of them to ~5 mm.
//
// ONE RIGID UNIT: two flat side plates with the treads, the riser and the undersides welded between them. Each plate ends in a
// hook that sits in a clevis bracket just inside the deck's front edge; the whole staircase turns 180° about those two bolts and
// lies upside down on the deck: the upper tread flat on it, the lower tread on the rubber bumpers of the removable step. That is
// why the UNDERSIDES carry grip pads too: folded, they are the steps you climb to the door.
//
// Coordinates here: [e, h] = metres outward from / above the hinge bolt with the treads level and the steps down, times K: the outline was first
// measured against a door frame drawn 3.5 % too large; the joint solve of all photos (docs/MEASURES.md) puts the whole unit at K of that.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { playSfx } from '../../core/audio.js';
import { labelPlane } from './util.js';
import { markDynamic } from './merge.js';

const K = 0.965, HINGE = { in: 0.029, below: 0.1025 };  // size of the unit; hinge bolt: behind the deck's front edge, below the deck surface
const HW = 0.3095, PT = 0.007;                          // half width over the side plates, plate thickness
const TOP1 = -0.111, TOP2 = -0.3268, UND1 = -0.181, UND2 = -0.380;   // tread tops and undersides
const DROOP = 0.015, FOLD = Math.PI - 0.0205;           // down, the unit hangs a touch below level (5911, 8330); folded, its lower tread rests on the 3rd step's rubber bumpers

const V2 = (x, y) => new THREE.Vector2(x, y);
/** Corners [e, h, r] of an open or closed outline, each rounded by r. */
export function fillet(pts, closed = true, n = 7) {
  const out = [];
  pts.forEach((q, i) => {
    if (!q[2] || (!closed && (i === 0 || i === pts.length - 1))) { out.push([q[0], q[1]]); return; }
    const A = pts[(i + pts.length - 1) % pts.length], B = pts[(i + 1) % pts.length];
    const u = [A[0] - q[0], A[1] - q[1]], v = [B[0] - q[0], B[1] - q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const half = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / lu / lv))) / 2, d = Math.min(q[2] / Math.tan(half), lu * 0.49, lv * 0.49), r = d * Math.tan(half);
    const b = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lb = Math.hypot(...b), D = r / Math.sin(half), c = [q[0] + b[0] / lb * D, q[1] + b[1] / lb * D];
    const a0 = Math.atan2(q[1] + u[1] / lu * d - c[1], q[0] + u[0] / lu * d - c[0]), a1 = Math.atan2(q[1] + v[1] / lv * d - c[1], q[0] + v[0] / lv * d - c[0]), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    for (let k = 0; k <= n; k++) out.push([c[0] + r * Math.cos(a0 + da * k / n), c[1] + r * Math.sin(a0 + da * k / n)]);
  });
  return out;
}
const circle = (e, h, r, n = 16) => Array.from({ length: n }, (_, i) => [e + r * Math.cos(-i / n * 2 * Math.PI), h + r * Math.sin(-i / n * 2 * Math.PI)]);

/** Smooth normals across edges flatter than `angle`, weighted by face size so that big flat faces stay flat right up to their rolled edges. */
export function softEdges(geo, angle = 0.55) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, n = P.count, N = new Float32Array(n * 3), at = new Map(), F = [], c = Math.cos(angle);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), key = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, keys = [];
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); d.fromBufferAttribute(P, i + 2).sub(a); const w = new THREE.Vector3().crossVectors(b, d), A = w.length(); F.push({ w, u: A ? w.clone().divideScalar(A) : w });
    for (let k = 0; k < 3; k++) { const q = keys[i + k] = key(i + k); if (!at.has(q)) at.set(q, []); at.get(q).push(i / 3); } }
  for (let i = 0; i < n; i++) { const f = F[(i / 3) | 0]; a.set(0, 0, 0); for (const j of at.get(keys[i])) if (F[j].u.dot(f.u) > c) a.add(F[j].w); if (!a.lengthSq()) a.copy(f.u); a.normalize().toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}
/** Outline [[e, h]…] extruded across the unit from z0 to z1, edges softened by `bevel`. */
function across(poly, z0, z1, material, { bevel = 0.0012, holes = [], crease = 0.55 } = {}) {
  const s = new THREE.Shape(poly.map(([e, h]) => V2(-e, h)));
  for (const q of holes) s.holes.push(new THREE.Path(q.map(([e, h]) => V2(-e, h))));
  let g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  g = softEdges(g, crease); g.translate(0, 0, z0 + bevel);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true;
  return m;
}
/** Bent sheet metal: the path is one face, the other lies `t` to its left (seen with e to the right, h up). */
function sheet(path, t, z0, z1, material) {
  const p = fillet(path, false), dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const back = p.map((q, i) => {
    const a = i ? dir(p[i - 1], q) : dir(q, p[i + 1]), b = i < p.length - 1 ? dir(q, p[i + 1]) : a, n = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(...n), k = t / (l * l / 2);   // mitred offset
    return [q[0] + n[0] * k, q[1] + n[1] * k];
  });
  return across([...p, ...back.reverse()], z0, z1, material, { bevel: 0.0008, crease: 0.7 });
}

/** Weld bead from a to b: a flat rope with the scales the torch leaves (5911). Lies against whatever is on both sides of it. */
export function bead(a, b, r, material, { flat = 0.8, seed = 1 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), T = B.clone().sub(A).normalize(), U = new THREE.Vector3(0, 1, 0).cross(T).lengthSq() < 0.1 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), N = new THREE.Vector3().crossVectors(T, U).normalize(), M = new THREE.Vector3().crossVectors(T, N), n = Math.max(3, Math.round(L / 0.0032)), S = 7, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const e = i === 0 || i === n, w = r * (e ? 0.35 : i % 2 ? 1.12 : 0.86) * (1 + 0.14 * Math.sin(i * 1.7 + seed * 2.1) + 0.08 * Math.sin(i * 0.6 + seed)), c = A.clone().addScaledVector(T, (i / n) * L); for (let j = 0; j < S; j++) { const q = j / S * Math.PI * 2; const p = c.clone().addScaledVector(N, Math.cos(q) * w).addScaledVector(M, Math.sin(q) * w * flat); pos.push(p.x, p.y, p.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) { const p = i * S + j, q = i * S + (j + 1) % S; idx.push(p, q, p + S, q, q + S, p + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.name = 'weld'; return m;
}

let gritMat = null;
/** Self-adhesive grip pad: grey-brown grit (3057, 3059). Extruded shapes carry UVs in metres. */
export function gripMaterial() {
  if (gritMat) return gritMat;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), d = g.createImageData(N, N);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N * N; i++) { const r = rnd(), v = r < 0.16 ? 74 + rnd() * 26 : r > 0.90 ? 160 + rnd() * 46 : 112 + rnd() * 30; d.data.set([v, v * 0.957, v * 0.872, 255], i * 4); }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.16, 1 / 0.16); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  gritMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.96 }); gritMat.name = 'gripPad';
  return gritMat;
}

/**
 * Build the steps. `root` is the bumper group (rig axes), `edge` = [x of the deck's front edge, y of the deck surface, z of the
 * unit's middle], `beamX` = where the bracket arms end. Returns the actuator (1 = down, 0 = folded) and the clickable parts.
 */
export function buildRearSteps(root, { edge: [xE, yD, zM], beamX, thick }) {
  const white = mat('powderWhite'), steel = new THREE.MeshStandardMaterial({ color: 0xc2c4c5, metalness: 0.55, roughness: 0.38 }), dull = new THREE.MeshStandardMaterial({ color: 0x8e9091, metalness: 0.6, roughness: 0.5 }), shade = new THREE.MeshStandardMaterial({ color: 0x100f0e, roughness: 1, envMapIntensity: 0.15 }), grip = gripMaterial(), parts = [];
  const hinge = new THREE.Group(); hinge.name = 'rearStepBrackets'; hinge.position.set(xE + HINGE.in, yD - HINGE.below, zM); hinge.scale.setScalar(K); root.add(hinge);
  const unit = markDynamic(new THREE.Group()); unit.name = 'rearSteps'; unit.userData.tread = true; hinge.add(unit);
  const put = (m, name) => { m.name = name; m.castShadow = m.receiveShadow = true; unit.add(m); parts.push(m); return m; };
  const zi = HW - PT;                                   // inner faces of the side plates

  // ---------- side plates: hook, neck, tread top, cut back along the riser, lower tread, long diagonal (2824, 1370) ----------
  const outline = fillet([[0.032, 0.021, 0.008], [0.032, -0.040, 0.012], [-0.041, -0.040, 0.007], [-0.041, TOP1 - 0.001, 0.018], [0.237, TOP1 - 0.001, 0.007], [0.181, TOP2 - 0.001, 0.016],
    [0.454, TOP2 - 0.001, 0.007], [0.440, -0.397, 0.010], [0.134, -0.397, 0.034], [-0.104, -0.172, 0.075], [-0.104, 0.021, 0.018]]);
  const hole = [0.1333, -0.2436], lockHole = [0.000, -0.029];
  for (const s of [-1, 1]) put(across(outline, s > 0 ? zi : -HW, s > 0 ? HW : -zi, white, { holes: [circle(...lockHole, 0.0052)] }), 'rearStepPlate');

  // ---------- treads, riser and undersides between the plates ----------
  const w = zi - 0.0002, LOW = TOP2 - 0.0024;            // LOW: the lower tread's sheet, under the front lip
  put(sheet([[0.212, -0.1545, 0], [0.2275, -0.153, 0.004], [0.237, TOP1, 0.007], [0.016, TOP1, 0.007], [0.016, -0.141, 0]], 0.004, -w, w, white), 'rearStepTread');            // upper tread: top with its folded-down lips
  put(across(fillet([[0.012, -0.1525], [0.2125, -0.1525], [0.2125, -0.1555], [0.012, -0.1555]]), -w, w, white, { bevel: 0.0005 }), 'rearStepTread');                        // its bottom, tacked to the lip in three places (5911)
  for (const [z, l] of [[-0.268, 0.062], [0.010, 0.060], [0.272, 0.058]]) put(bead([-0.2140, -0.1550, z - l / 2], [-0.2140, -0.1550, z + l / 2], 0.0044, white, { flat: 0.6, seed: z * 40 }), 'rearStepWeld');
  put(sheet([[0.003, -0.139, 0], [0.003, UND1, 0.009], [0.219, UND1, 0.004], [0.219, UND2, 0.011], [0.470, UND2, 0.008], [0.470, TOP2, 0.008], [0.416, TOP2, 0]], 0.0038, -w, w, white), 'rearStepBack');   // one bent sheet: upper underside, back of the riser, lower underside and the lower tread's front lip
  put(across(fillet([[0.2235, -0.1765], [0.230, -0.1765, 0.0055], [0.230, TOP2 - 0.003], [0.2235, TOP2 - 0.003]]), -w - 0.0020, w + 0.0020, white, { bevel: 0.0006 }), 'rearStepRiser');
  put(across(fillet([[0.222, LOW - 0.0020], [0.424, LOW - 0.0020], [0.424, LOW], [0.222, LOW]]), -w, w, white, { bevel: 0.0004 }), 'rearStepTread');
  for (const s of [-1, 1]) { const f = across(fillet([[0.229, -0.178, 0.003], [0.229, TOP2 - 0.003], [0.176, TOP2 - 0.003], [0.176, TOP2 + 0.020], [0.214, -0.178]]), -0.0010, 0.0010, white, { bevel: 0.0004 }); f.position.z = s * (zi + 0.0011); put(f, 'rearStepRiserFlange'); }   // the riser's folded sides fill the gap where the plates are cut back (3059)
  put(across([[0.150, -0.1575], [0.154, -0.1575], [0.154, -0.1755], [0.2225, -0.1755], [0.2225, -0.1765], [0.150, -0.1765]], -w + 0.001, w - 0.001, shade, { bevel: 0.0002 }), 'rearStepHollow');      // the dark slot between the upper tread and the riser
  put(across([[0.456, UND2 + 0.0055], [0.4645, UND2 + 0.0055], [0.4645, TOP2 - 0.0055], [0.456, TOP2 - 0.0055]], -w + 0.008, w - 0.008, shade, { bevel: 0.0002 }), 'rearStepHollow');
  for (const s of [-1, 1]) { const q = across([[0.152, -0.1575], [0.2250, -0.1575], [0.2205, -0.1757], [0.152, -0.1757]], -0.0004, 0.0004, shade, { bevel: 0.0001 }); q.position.z = s * (w - 0.0003); put(q, 'rearStepHollow'); }
  const pad = (e0, e1, h, half, up, front = 0.020) => {
    const sh = new THREE.Shape(fillet([[-half, -e1, front], [half, -e1, front], [half, -e0, 0.020], [-half, -e0, 0.020]], true, 6).map(([x, y]) => V2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0011, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI / 2);      // grit up, long side across
    if (!up) g.rotateX(Math.PI);
    const m = new THREE.Mesh(g, grip); m.position.set(0, h, 0); return put(m, 'rearStepPad');
  };
  pad(0.024, 0.214, TOP1, 0.264, true); pad(0.262, 0.4158, LOW, 0.270, true, 0.0015);      // the lower one butts against the edge of the front lip, which lies on its tread (3059): 6 mm of bare sheet between them were a dotted line
  pad(0.026, 0.204, -0.1555, 0.262, false); pad(0.026, 0.204, UND1, 0.262, false); pad(0.243, 0.436, UND2, 0.262, false);
  for (const s of [-1, 1]) {                             // weld between the lip's ends and the plates (5911)
    put(bead([-0.2362, TOP1 - 0.004, s * (zi - 0.0010)], [-0.2270, -0.1530, s * (zi - 0.0010)], 0.0040, white, { seed: s }), 'rearStepWeld');
    put(bead([-0.4550, TOP2 - 0.008, s * (zi + 0.0025)], [-0.4460, TOP2 - 0.052, s * (zi + 0.0025)], 0.0042, white, { seed: 3 + s }), 'rearStepWeld');      // and between the lower tread's front and the plate's edge
  }

  // ---------- spring pins on lanyards in the middle of each plate, as in every photo ----------
  const lanyards = [];
  for (const s of [-1, 1]) {
    const face = s * HW, tip = [0.2480, -0.3425], tab = across(fillet([[0.246, -0.3375, 0.004], [0.246, -0.3475, 0.004], [0.276, -0.3515, 0.004], [0.276, -0.3415, 0.004]]), -0.0008, 0.0008, steel, { bevel: 0.0003, holes: [circle(0.2515, -0.3428, 0.0022, 10)] });
    tab.position.z = face + s * 0.0012; put(tab, 'rearStepTab');
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 14, 8), dull); rivet.scale.z = 0.5; rivet.position.set(-0.269, -0.3460, face + s * 0.0022); put(rivet, 'rearStepTab');
    const scuff = labelPlane(0.085, 0.085, (c, W, H) => {   // the ring has worn faint circles into the powder coat (3059, 2824)
      c.translate(W / 2, H / 2); c.lineCap = 'round';
      for (const [r, a, b, al, lw] of [[0.36, 2.2, 5.0, 0.13, 0.026], [0.33, 3.1, 3.9, 0.16, 0.022], [0.24, 0.3, 1.5, 0.09, 0.030], [0.30, 5.4, 6.1, 0.10, 0.026]]) { c.strokeStyle = `rgba(70,66,60,${al})`; c.lineWidth = W * lw; c.beginPath(); c.arc(0, 0, W * r, a, b); c.stroke(); }
      const q = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.30); q.addColorStop(0, 'rgba(80,74,66,0.26)'); q.addColorStop(1, 'rgba(80,74,66,0)'); c.fillStyle = q; c.fillRect(-W / 2, -H / 2, W, H);
    }, { pxPerM: 2400 });
    scuff.position.set(-hole[0], hole[1], face + s * 0.0010); if (s < 0) scuff.rotation.y = Math.PI; scuff.castShadow = false; scuff.material.depthWrite = false; unit.add(scuff);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, PT + 0.024, 16).rotateX(Math.PI / 2), steel); shaft.position.set(-hole[0], hole[1], face - s * 0.0075); put(shaft, 'rearStepPin');
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 12, 8), dull); ball.scale.z = 0.8; ball.position.set(-hole[0], hole[1], face + s * 0.0052); put(ball, 'rearStepPin');
    const ring = markDynamic(new THREE.Group()); ring.position.set(-hole[0], hole[1], face + s * 0.0062); unit.add(ring);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.0150, 0.0011, 8, 36), dull); hoop.position.y = -0.0136; hoop.rotation.x = s * 0.10; hoop.castShadow = true; hoop.name = 'rearStepRing'; ring.add(hoop);
    const cable = markDynamic(new THREE.Mesh(new THREE.BufferGeometry(), dull)); cable.name = 'rearStepLanyard'; cable.castShadow = true; unit.add(cable);
    lanyards.push({ s, ring, cable, from: new THREE.Vector3(-0.2515, -0.3428, face + s * 0.0030) });
  }
  const hangLanyards = (a) => {                          // rings and cables hang by gravity whatever way up the unit is
    const g = new THREE.Vector3(-Math.sin(a), -Math.cos(a), 0);
    for (const L of lanyards) {
      const to = L.ring.position.clone().addScaledVector(g, 0.0284); to.z += L.s * 0.0012;
      const c = L.from.distanceTo(to), sag = Math.sqrt(Math.max(0, (Math.max(0.152, c + 0.004) - c) * c * 0.375));
      const mid = L.from.clone().lerp(to, 0.5).addScaledVector(g, Math.min(0.05, sag) * 1.5); mid.z += L.s * 0.006;
      const dir = to.clone().sub(L.ring.position); L.ring.rotation.z = Math.atan2(dir.x, -dir.y);
      L.cable.geometry.dispose(); L.cable.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(L.from, mid, to), 26, 0.0010, 6, false);
    }
  };

  // ---------- clevis brackets under the deck edge: two plates per side, a bolt through both and the hook between them (1370, 5813) ----------
  const eIn = -(beamX - (xE + HINGE.in)) / K, hD = (HINGE.below - thick) / K;               // where the arms meet the beam; underside of the deck
  const lug = fillet([[0.030, hD, 0], [0.030, 0.028, 0.012], [0.036, 0.012, 0.018], [0.030, -0.024, 0.030], [-0.026, -0.024, 0.030], [-0.050, 0.006, 0.016], [eIn, 0.002, 0], [eIn, hD, 0]]);
  const hex = (r, l) => new THREE.CylinderGeometry(r, r, l, 6).rotateX(Math.PI / 2), disc = (r, l) => new THREE.CylinderGeometry(r, r, l, 28).rotateX(Math.PI / 2);
  const fix = (g, e, h, z, m, name) => { const o = new THREE.Mesh(g, m); o.position.set(-e, h, z); o.name = name; o.castShadow = o.receiveShadow = true; hinge.add(o); return o; };
  for (const s of [-1, 1]) {
    const mid = s * (HW - PT / 2), out = mid + s * 0.0115, inn = mid - s * 0.0115;  // middle of the hook, outer and inner bracket plates
    for (const z of [out, inn]) { const p = across(lug, z - 0.003, z + 0.003, white, { bevel: 0.0010, holes: [circle(0, 0.029, 0.0052)] }); p.name = 'rearStepBracket'; hinge.add(p); }
    fix(disc(0.0062, 0.050), 0, 0, mid, steel, 'rearStepBolt');
    for (const z of [mid + s * 0.0058, mid - s * 0.0058]) fix(disc(0.0165, 0.0040), 0, 0, z, white, 'rearStepSpacer');
    for (const [z, k] of [[out, s], [inn, -s]]) { fix(disc(0.0165, 0.0022), 0, 0, z + k * 0.0041, steel, 'rearStepWasher'); fix(hex(0.0108, 0.0080), 0, 0, z + k * 0.0091, dull, 'rearStepBolt'); }
    for (const e of [-0.036, -0.075]) { fix(disc(0.0045, 0.040), e, 0.041, mid, dull, 'rearStepArmBolt'); for (const [z, k] of [[out, s], [inn, -s]]) fix(hex(0.0078, 0.0050), e, 0.041, z + k * 0.0054, dull, 'rearStepArmBolt'); }
    const arm = across([[-0.054, hD - 0.001], [-0.054, 0.030], [eIn, 0.030], [eIn, hD - 0.001]], mid - 0.0080, mid + 0.0080, white); arm.name = 'rearStepArm'; hinge.add(arm);
  }
  // travel lock on the driver side: a pin with a long wire handle through the hook, pushed through the bracket as well once folded
  const lock = markDynamic(new THREE.Group()); unit.add(lock);
  { const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; m.name = 'rearStepLock'; lock.add(m); parts.push(m); };
    add(new THREE.Mesh(disc(0.0044, 0.052), steel), 0, 0, 0);
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -0.024], [0, 0.0005, -0.045], [0, -0.001, -0.075], [0, -0.003, -0.104]].map((p) => new THREE.Vector3(...p))), 20, 0.0024, 8, false), dull), 0, 0, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), dull), 0, -0.003, -0.105);
    add(new THREE.Mesh(disc(0.0070, 0.0030), steel), 0, 0, -0.0205); }
  const lockZ = -(HW - PT / 2);

  const act = new Actuator({
    duration: 3, ease: ease.linear, value: 1,
    apply: (t) => {                                      // pull the lock, turn the whole staircase over, push the lock back in
      const k = 1 - ease.inOut(seg(t, 0.08, 0.92)), a = DROOP * (1 - k) - FOLD * k;
      unit.rotation.z = a; hangLanyards(a);
      lock.position.set(-lockHole[0], lockHole[1], lockZ - 0.045 * Math.min(seg(t, 0, 0.08), 1 - seg(t, 0.92, 1)));
    },
    onArrive: () => playSfx('thunk', hinge, { zone: 'outside', volume: 0.5 }),
  });
  // walking surfaces when folded, above the deck: [outer edge, inner edge] behind the deck's front edge, height
  const D = (e) => HINGE.in + e * K, folded = [{ from: D(0.003), to: D(0.219), y: -UND1 * K - HINGE.below }, { from: D(0.219), to: D(0.4525), y: -UND2 * K - HINGE.below }];
  return { act, parts, folded, halfWidth: HW * K };
}
