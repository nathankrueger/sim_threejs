// The two towels over the oven handle (3103, 3101, 2338, 7879): an off-white waffle towel toward the sink, a yellow terry cloth toward the
// fridge. Each is one closed sheet laid over the bar, with folds that grow downward; the group hangs on the bar's axis, so range.js can turn
// it back as the door opens and the towels go on hanging straight down (3101, 5576).
import * as THREE from 'three';
import { generateSet } from '../../../core/textures.js';
import { makeNoise } from '../../../core/noise.js';

/** waffle weave: square pits about 6 mm apart between raised ribs of thread */
function waffle() {
  const N = 256, C = 4, n = makeNoise(31), rib = (t) => { const d = Math.abs(t - Math.floor(t) - 0.5) * 2; return Math.pow(d, 2.2); };                 // 1 on a rib, 0 in the middle of a pit
  const s = generateSet('waffleTowel', N, N, (u, v) => {
    const a = rib(u * C), b = rib(v * C), h = Math.max(a, b * 0.92), yarn = 0.5 + 0.5 * Math.sin((a > b ? v : u) * N * 0.55), f = n(u * 60 + 9, v * 60 + 9) - 0.5, k = 0.80 + 0.20 * h + 0.05 * yarn * h + 0.05 * f;
    return [232 * k, 226 * k, 213 * k, 0.15 + 0.75 * h + 0.10 * yarn * h, 0.95];
  }, { normalStrength: 3.2 });
  const m = new THREE.MeshPhysicalMaterial({ name: 'waffleTowel', map: s.map, normalMap: s.normalMap, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x8d897f), side: THREE.FrontSide });
  return { m, tile: 0.0245 };
}
/** short looped terry */
function terry() {
  const N = 256, n = makeNoise(57), s = generateSet('terryTowel', N, N, (u, v) => { const w = (f, o) => n(((u * f) % f) + o, ((v * f) % f) + o), k = 0.80 + 0.26 * w(70, 3) + 0.10 * (w(18, 40) - 0.5); return [238 * k, 170 * k, 42 * k * k, 0.2 + 0.7 * w(70, 3), 1]; }, { normalStrength: 2.2 });
  return { m: new THREE.MeshPhysicalMaterial({ name: 'terryTowel', map: s.map, normalMap: s.normalMap, roughness: 1, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x9a6a10) }), tile: 0.040 };
}

/**
 * One towel. x: middle along the bar; w: width; front / back: how far it hangs down on either side; R: radius of the bend over the bar;
 * pinch: how much it is gathered at the bar (0..1); room: free depth behind it before the oven door; th: thickness.
 */
function drape({ x, w, front, back, R, pinch, room, th, seed, folds, amp, tile }) {
  const NU = 44, arc = Math.PI * R, L = back + arc + front, NV = Math.round(L / 0.0055), n = makeNoise(seed), mid = [], q = new THREE.Vector3();
  const at = (u, t, o) => {
    const hem = 1 + 0.035 * (n(u * 2.2 + 7, 3) - 0.5) + 0.03 * u, s = t * L, side = s < back ? -1 : 1, drop = s < back ? back - s : Math.max(0, s - back - arc) * hem, a = s < back ? 0 : Math.min(Math.PI, (s - back) / R), g = 1 - Math.exp(-drop / 0.075);
    const wave = Math.sin(u * Math.PI * folds + seed + 0.9 * Math.sin(drop * 7 + seed)) + 0.45 * Math.sin(u * Math.PI * folds * 1.9 + seed * 2.3 + drop * 5);
    let z = -Math.cos(a) * R + side * drop * 0.02, y = Math.sin(a) * R - drop;
    const push = amp * g * wave + (n(u * 3 + 20, drop * 14 + 20) - 0.5) * 0.008 * g; z += side > 0 ? push + amp * 0.9 * g : Math.max(-room, Math.min(0, push - amp * 0.5 * g));
    const gather = 1 - pinch * Math.exp(-drop / 0.10), sway = 0.012 * g * Math.sin(seed * 1.7 + drop * 4);
    return o.set(x + u * w * gather + sway * side * 0.6, y, z);
  };
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) mid.push(at(i / NU - 0.5, j / NV, new THREE.Vector3()));
  // thickness: the middle surface pushed out both ways along its normal, edges closed
  const id = (i, j) => j * (NU + 1) + i, pos = [], uv = [], idx = [], du = new THREE.Vector3(), dv = new THREE.Vector3();
  for (const sg of [1, -1]) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    du.subVectors(mid[id(Math.min(NU, i + 1), j)], mid[id(Math.max(0, i - 1), j)]); dv.subVectors(mid[id(i, Math.min(NV, j + 1))], mid[id(i, Math.max(0, j - 1))]); q.crossVectors(du, dv).normalize();
    const e = Math.min(1, Math.min(i, NU - i) / 1.2 + 0.35, Math.min(j, NV - j) / 1.5 + 0.35); const p = mid[id(i, j)]; pos.push(p.x + q.x * sg * th / 2 * e, p.y + q.y * sg * th / 2 * e, p.z + q.z * sg * th / 2 * e); uv.push((i / NU - 0.5) * w / tile, j / NV * L / tile);
  }
  const M = (NU + 1) * (NV + 1);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.push(a, b, c, b, d, c, M + a, M + c, M + b, M + b, M + c, M + d); }
  for (let j = 0; j < NV; j++) for (const [i, f] of [[0, 1], [NU, 0]]) { const a = id(i, j), c = id(i, j + 1); f ? idx.push(a, c, M + a, c, M + c, M + a) : idx.push(a, M + a, c, c, M + a, M + c); }
  for (let i = 0; i < NU; i++) for (const [j, f] of [[0, 0], [NV, 1]]) { const a = id(i, j), b = id(i + 1, j); f ? idx.push(a, b, M + a, b, M + b, M + a) : idx.push(a, M + a, b, b, M + a, M + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** R: half depth of the bar with a little air; room: free depth between the bar's back and the door */
export function ovenTowels({ R = 0.0150, room = 0.012 } = {}) {
  const g = new THREE.Group(); g.name = 'ovenTowels'; const W = waffle(), Y = terry();
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.userData.noPick = o.userData.noMerge = true; g.add(o); };      // the cursor goes through them to the oven door
  add(drape({ x: -0.074, w: 0.212, front: 0.300, back: 0.235, R, pinch: 0.10, room, th: 0.0046, seed: 1.7, folds: 2.6, amp: 0.0095, tile: W.tile }), W.m);
  add(drape({ x: 0.137, w: 0.198, front: 0.205, back: 0.165, R: R + 0.0004, pinch: 0.36, room, th: 0.0030, seed: 4.2, folds: 3.4, amp: 0.0120, tile: Y.tile }), Y.m);
  return g;
}
