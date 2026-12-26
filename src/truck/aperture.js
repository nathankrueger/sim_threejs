// Door openings: what you see of the body with a door open (photos 5490, 5491, 7874): a black ribbed scuff plate over the sill that
// climbs in one piece into the kick panel ahead of the front door, painted posts, one moulded trim on each of the B- and C-pillars from
// the headliner to the sill, and a rubber seal running unbroken round each opening: it hides where the paint begins. Along the
// windshield: the padded A-pillar trims with the grab handle moulded into them and the tweeter let in below it (5488, 7874), and the
// soft rails over the doors. Built right-hand side, mirrored for the left. Not in any photo, so inferred: the sill of the rear doors.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { D, beltAt, GHO, ghZ, mono, offPath, skinY } from './dims.js';
import { TM } from './mats.js';
import { PM } from './doorpanel.js';
import { bead, dense, fillet, lerp, sdf, ss } from './sculpt.js';
import { headSide, hidden, SIDE } from './overhead.js';
import { slab, shapeFrom, pillarRim, RIM_V } from './body-cab.js';
import { label, labelMesh } from './dash-kit.js';
import { FOOT } from './dash-low.js';
import { carpetAt, wallN } from './footwell.js';

const ribGeo = new THREE.CylinderGeometry(0.0034, 0.0034, 0.0640, 5, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);      // half round, lying across the sill
const tile = (w, h, r) => shapeFrom(fillet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, 3));
let handleGeo = null;                                            // the same on both sides
/** Section [[z, y], ...] run along X from x0 to x1, normals facing out/up. */
function runX(sec, x0, x1, m, name) {
  const pos = [], idx = [], n = sec.length;
  const pts = []; sec.forEach((p, i) => { if (i) { const q = sec[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.002, l * 0.3) / l; pts.push([q[0] + (p[0] - q[0]) * e, q[1] + (p[1] - q[1]) * e], [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); } else pts.push(p); if (i === n - 1) pts.push(p); });
  for (const x of [x0, x1]) for (const [z, y] of pts) pos.push(x, y, z);
  const N = pts.length; for (let j = 0; j < N - 1; j++) idx.push(j, N + j, j + 1, j + 1, N + j, N + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; return o;
}

/** Grid of 3D points (rows[i][j]) as a smooth skin; `out(p)` tells which way it faces. */
function web(rows, m, name, out) {
  const n = rows[0].length, idx = [], pos = rows.flat(2); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flatMap((r, i) => r.flatMap((_, j) => [i / 20, j / 20])), 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, k = ((rows.length >> 1) * n + (n >> 1)), o = out(rows[rows.length >> 1][n >> 1]);
  if (N.getX(k) * o[0] + N.getY(k) * o[1] + N.getZ(k) * o[2] < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; return q;
}

/** Skin of the solid f(x, y, z) < 0 inside a box, about `h` between its points (surface nets); `keep(p)`: which of it is wanted, `face`: field the light sees, if it is another. For shapes that flow into each other. */
function blob(...a) { return made('aperture.blob', blobNow, a); }
function blobNow(f, lo, hi, h, keep, face = f) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), id = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const V = new Map(), pos = [], idx = [], C = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2]), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { const v = C.map(([a, b, c]) => F[id(i + a, j + b, k + c)]); let m = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); m++; } if (m) { V.set(id(i, j, k), pos.length / 3); pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h); } }
  const ok = []; for (let i = 0; i < pos.length; i += 3) ok.push(keep(pos[i], pos[i + 1], pos[i + 2]));
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = F[id(i, j, k)]; for (const [q, u, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = F[id(i + q[0], j + q[1], k + q[2])]; if ((a < 0) === (b < 0)) continue; const c = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([s, t]) => V.get(id(i - s * u[0] - t * w[0], j - s * u[1] - t * w[1], k - s * u[2] - t * w[2]))); if (c.some((x) => x === undefined) || !c.some((x) => ok[x])) continue; if (a < 0) idx.push(c[0], c[1], c[2], c[0], c[2], c[3]); else idx.push(c[0], c[2], c[1], c[0], c[3], c[2]); } }
  const e = 0.0006, nor = []; for (let i = 0; i < pos.length; i += 3) { const p = pos.slice(i, i + 3), g = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return face(...a) - face(...b); }), l = Math.hypot(...g) || 1; nor.push(...g.map((v) => v / l)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}
/** cabin face of the B- and C-pillar trims at height y: parallel to the glass above the belt, upright below it */
const trimZ = (y) => Math.min(0.8015, ghZ(y) - 0.077);
const HX = 3.657;                                               // seal ahead of the front door
/** outer edge of the scuff plate, distance from the middle: 88 cm along the sill, drawing in to the hinge side's seal as it climbs (5491) */
const plateZ = (x) => { const T = [[3.30, 0.8800], [3.40, 0.8765], [3.46, 0.8640], [3.525, 0.8480], [3.60, 0.8310], [3.64, 0.8180], [3.6525, 0.8135]]; let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const [a, b] = [T[i - 1], T[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };

/**
 * The swelling round the tweeter's mesh, M[row][column] = [how far, distance from the mesh's middle], is worked out anew between the mesh and the glass: the calmest sheet there is that lies in the mesh's plane under
 * it and runs out to nothing at the glass and up the pillar. (It fell off in a ring; the quads of the trim were twisted by up to 25° there, and the shade in the corners, which sees every triangle, drew them.)
 */
function calm(M, rows) {
  const i0 = rows.findIndex((r) => r[9][1] > 1.450), i1 = rows.findIndex((r, i) => i > i0 && r.every((_, j) => j < 7 || M[i][j][1] > 0.115)), at = new Map(), U = []; if (i0 < 0 || i1 < 0) return;
  for (let i = i0; i < i1; i++) for (let j = 7; j < 18; j++) if (M[i][j][1] > 0.0375) { at.set(i * 32 + j, U.length); U.push([i, j]); }
  const n = U.length, A = Array.from({ length: n }, () => new Float64Array(n + 1)), term = (L, w) => { const f = L.reduce((c, [i, j, k]) => (at.has(i * 32 + j) ? c : c + k * M[i][j][0]), 0); for (const [i, j, k] of L) { const a = at.get(i * 32 + j); if (a === undefined) continue; for (const [p, q, l] of L) { const b = at.get(p * 32 + q); if (b !== undefined) A[a][b] += w * k * l; } A[a][n] -= w * k * f; } };
  for (let i = i0; i < i1 + 1; i++) for (let j = 6; j < 19; j++) { if (j > 6 && j < 18) term([[i, j - 1, 1], [i, j, -2], [i, j + 1, 1]], 1); if (i > i0 && i < i1) term([[i - 1, j, 1], [i, j, -2], [i + 1, j, 1]], 1); if (j < 18 && i < i1) term([[i, j, 1], [i + 1, j, -1], [i, j + 1, -1], [i + 1, j + 1, 1]], 2); }
  for (let a = 0; a < n; a++) { for (let b = a + 1; b < n; b++) { const k = A[b][a] / A[a][a]; if (k) for (let c = a; c <= n; c++) A[b][c] -= k * A[a][c]; } }
  for (let a = n - 1; a >= 0; a--) { let v = A[a][n]; for (let b = a + 1; b < n; b++) v -= A[a][b] * M[U[b][0]][U[b][1]][0]; M[U[a][0]][U[a][1]][0] = v / A[a][a]; }
}

/**
 * One padded trim from the dash end up the A-pillar and back over both doors. It starts at the opening's rubber seal, rounds
 * over into the cabin and ends behind the windshield's black border (pillar) or under the headliner (rail).
 */
function pillarTrims(root, cab, { pillarTrim, headliner }) {
  const SN = Math.sin(Math.atan(Math.tan(D.tumble))), CS = Math.cos(D.tumble), at = (x, y, d) => [x, y - d * SN, skinY(y, x) - d * CS];   // d behind the painted skin
  const FX = D.frontDoor[1], line = dense([[FX, 1.24], ...GHO.front.cut.slice().reverse(), ...GHO.rear.cut.filter((p) => p[0] > 1.74), [1.545, 1.967]], 0.014).flatMap((p, i, a) => { const q = a[i + 1]; return q && p[0] > 3.16 && p[0] < 3.27 ? [p, ...[1, 2].map((k) => Object.assign(p.map((v, j) => lerp(v, q[j], k / 3)), { extra: true }))] : [p]; }), inw = offPath(line, 1);
  // ahead of the front door the seal draws back 10 cm to the hinge post and sits deeper (5491)
  const S = line.map(([x, y], i) => { const h = x > 3.4 ? ss(1.64, 1.45, y) : 0, e = lerp(0.012, 0.098, h), ux = inw[i][0] - x, uy = inw[i][1] - y; const Y = y + uy * e; return { x: Math.min(x + ux * e, HX - 1.6 * Math.max(0, Y - 1.47) ** 1.7), y: Y, d: lerp(0.047, (skinY(y, x) - 0.8200) / CS, h), h, cx: x, cy: y, ux, uy }; });
  const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const i0 = line.findIndex((p) => p[1] > 1.45), TX = D.windshield.tx, i1 = line.findIndex((p) => p[0] < TX - 0.001), mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
  const W0 = pillarRim(0.02), seam = line.findIndex((p) => p[0] < 3.25), up = (i) => (len[i] - len[i0]) / (len[i1] - len[i0]), VS = lerp(0.02, 0.985, up(seam));      // seam: where the headliner laps over the pillar trim (5490, 5488, 7874)
  // where the trim ends: along the glass up to the seam, round the corner of the windshield on the headliner's own edge, then into the headliner without a crease (n: which way it faces there)
  const inner = (i) => {
    const x = line[i][0]; if (i < i0) return { p: [W0[0], W0[1] - (1.45 - line[i][1]), W0[2]], on: 0 };
    if (i <= seam) { const v = lerp(0.02, 0.985, up(i)); return { p: pillarRim(v - (VS - RIM_V) * ss(0.45, 1, v / VS) ** 1.5), on: 0 }; }
    const d = Math.max(1.53, x) - 3.00, D1 = line[seam][0] - 3.00; return headSide(d <= 0 ? d : d + (SIDE - D1) * (d / D1) ** 2);
  };
  const rows = S.map((q, i) => {
    const { p: w, n, on } = inner(i), r = ss(3.42, 3.27, line[i][0]), k = i > seam ? Math.max(on, ss(0, 12, i - seam)) : 0, a0 = at(q.x, q.y, q.d), a1 = at(q.x + q.ux * lerp(0.001, 0.010, r), q.y + q.uy * lerp(0.001, 0.010, r), q.d + 0.036); let a2 = [w[0] - 0.034, w[1] - 0.026, w[2] - 0.006];
    if (n && k > 0) { const e = a0.map((v, j) => v - w[j]), h = e[0] * n[0] + e[1] * n[1] + e[2] * n[2], f = e.map((v, j) => v - h * n[j]), l = 0.42 * Math.hypot(...e) / Math.hypot(...f); a2 = mix3(a2, w.map((v, j) => v + f[j] * l), k); }
    const pts = Array.from({ length: 19 }, (_, j) => { const t = j / 18, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((k) => c[0] * a0[k] + c[1] * a1[k] + c[2] * a2[k] + c[3] * w[k]); });
    const q2 = on, tail = (a, b) => w.map((v, k) => v + lerp(a[k], b[k], q2));   // the last two: closing up to 1 mm short of the glass, or up behind the headliner
    return [...pts, tail([0.0014, 0.0025, 0], [0, 0.5 * hidden(w[0]), -0.002]), tail([0.0025, 0.0044, 0], [0, hidden(w[0]), -0.003])];
  });
  // the trim swells to meet the tweeter's mesh, so that it lies flush in it, and stands on the end of the dash as wide as that (7874, 5490); this point is where the views of 5488 and 5490 meet, within 0.2 mm
  const TW = [3.606, 1.574, 0.7225], TN = [-0.470, 0.080, -0.879]; const M = rows.map((r) => r.map((p, j) => { const d = p.map((v, k) => v - TW[k]), h = d[0] * TN[0] + d[1] * TN[1] + d[2] * TN[2], c = Math.max(0, d[1]), g = d[0] * TN[0] + c * TN[1] + d[2] * TN[2], q = Math.hypot(d[0] - TN[0] * g, c - TN[1] * g, d[2] - TN[2] * g), m = -(h + 0.0008) * ss(0.105, 0.036, q) * ss(0, 6, j) * ss(1.435, 1.470, p[1]); return [Math.max(0, m), q]; }));
  calm(M, rows); rows.forEach((r, i) => r.forEach((p, j) => { const m = M[i][j][0]; if (m > 0) p.forEach((v, k) => { p[k] = v + TN[k] * m; }); }));
  // Beside the door that is not enough: there the mesh stands 2 to 5 cm in front of the pillar, and seen from the open door one looked behind it into nothing (691). In the photos the trim comes out to it in one hollow
  // sweep from the seal and ends right at the mesh's edge (7874, 5490); how it runs on behind that edge is inferred. e: across the mesh, forward; h: along its axis; v: up
  const E = [0.8818, 0, -0.4715], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], RT = 0.0370, inMesh = (p) => { const d = p.map((v, k) => v - TW[k]), h = dot(d, TN), e = dot(d, E); return { h, e, v: Math.hypot(...d.map((x, k) => x - h * TN[k] - e * E[k])) * Math.sign(d[1] - h * TN[1]) }; };
  const house = (r) => { const s0 = inMesh(r[0]); return r.map((p, j) => { if (j < 1 || j > 5) return p; const q = inMesh(p), k = ss(RT + 0.034, RT, Math.abs(q.v)), u = j / 5, e = Math.min(q.e, lerp(s0.e, -Math.sqrt(Math.max(0, RT * RT - q.v * q.v)), u * u)), h = Math.max(q.h, lerp(s0.h, -0.0040, u)); return p.map((x, m) => x + k * ((e - q.e) * E[m] + (h - q.h) * TN[m])); }); };
  // (twice as many rows round the mesh, a sixth of them where the trim runs straight down behind the end of the dash)
  const trimRows = rows.slice(0, seam + 1).flatMap((r, i) => { const y = line[i][1]; return y < 1.40 && i % 6 ? [] : y > 1.555 && y < 1.60 ? [house(r), house(r.map((p, j) => mix3(p, rows[i + 1][j], 0.5)))] : [house(r)]; });
  const inside = () => [-0.6, -0.2, -0.7];
  root.add(web(trimRows, pillarTrim, 'aPillarTrim', inside));
  // the headliner's own edge over the doors laps over the pillar trim; its last columns take the headliner's direction, so that light runs across from one to the other
  { const I = rows.map((_, i) => i).slice(seam).filter((i, k, a) => line[i][0] > 2.98 || k % 2 === 0 || k === a.length - 1), E = I.map(inner), C = rows[0].length;
    const o = web(I.map((i, r) => rows[i].map(([x, y, z], j) => { const k = Math.min(1, j / 3) * 0.0015 * (1 - E[r].on * ss(12, 18, j)); return [x, y - k * 0.5, z - k * 0.8]; })), headliner, 'roofRailTrim', inside), N = o.geometry.attributes.normal, was = N.array.slice(), F = I.findIndex((i) => line[i][0] < 3.04);
    for (let r = 0; r < F; r++) for (let j = 2; j < 19; j++) { let x = 0, y = 0, z = 0; for (let k = -11; k <= 11; k++) { const q = (Math.min(F, Math.max(0, r + k)) * C + j) * 3, w = 12 - Math.abs(k); x += was[q] * w; y += was[q + 1] * w; z += was[q + 2] * w; } const l = Math.hypot(x, y, z); N.setXYZ(r * C + j, x / l, y / l, z / l); }      // round the windshield's corner, where the line it ends on turns: one soft bend of light, no fan of creases
    E.forEach(({ n, on }, r) => { if (on) for (const [j, k] of [[13, 0.1], [14, 0.25], [15, 0.45], [16, 0.7], [17, 0.9], [18, 1], [19, 1], [20, 1]]) { const q = r * C + j, m = [N.getX(q), N.getY(q), N.getZ(q)].map((v, c) => lerp(v, n[c], k * on)), l = Math.hypot(...m); N.setXYZ(q, m[0] / l, m[1] / l, m[2] / l); } }); root.add(o); }
  root.add(web([seam, seam + 1].map((i) => rows[i].map(([x, y, z]) => [x + (i === seam ? 0.0004 : 0), y - 0.0002, z - 0.0002])), PM.pocket(), 'aPillarTrimSeam', inside));
  // painted hinge face between the shut line and the seal, ahead of the front door
  const hf = S.filter((q) => q.h > 0); root.add(web(hf.map((q) => [at(q.cx - q.ux * 0.002, q.cy - q.uy * 0.002, 0.028), at(q.cx - q.ux * 0.0015, q.cy - q.uy * 0.0015, 0.060), at(q.cx + q.ux * 0.001, q.cy + q.uy * 0.001, Math.min(q.d, 0.084)), at(lerp(q.cx, q.x, 0.55), lerp(q.cy, q.y, 0.55), lerp(0.050, 0.098, q.h)), at(q.x, q.y, q.d + 0.006)]), TM.jamb(), 'hingeFace', () => [0, 0, 1]));

  // ---- a frame on the trim: point, along the pillar (up), out into the cabin, across
  const V = (p) => new THREE.Vector3(...p), spot = (f, w) => {
    const L = len[i0] + (len[i1] - len[i0]) * f; let i = i0; while (len[i + 1] < L) i++; const k = (L - len[i]) / (len[i + 1] - len[i]), P = (o, u) => { const a = rows[i + o], t = u * 18, j = Math.min(17, Math.floor(t)); return V(mix3(mix3(a[j], a[j + 1], t - j), mix3(rows[i + o + 1][j], rows[i + o + 1][j + 1], t - j), k)); };
    const p = P(0, w), A = P(4, w).sub(P(-4, w)).normalize(), c = P(0, Math.min(1, w + 0.08)).sub(P(0, Math.max(0, w - 0.08))), O = c.cross(A).normalize(); if (O.x > 0) O.negate(); return { p, A, O, B: A.clone().cross(O).normalize() };
  };
  // grab handle: a 36 mm thick wing of the trim that reaches into the cabin, with an opening in it and a fine parting line round the opening on either
  // face (outer face in 7874, 5490 and 5491, inner face in 5488, together: the long side 20 cm, the grip 15 cm; its plane leans 29° against the trim)
  {
    let f = 0.4; for (let t = 0.25, m = 9; t < 0.70; t += 0.01) { const { p } = spot(t, 0.42), d = Math.hypot(p.x - 3.4425, p.y - 1.685); if (d < m) { m = d; f = t; } }
    const F = spot(f, 0.42), A = F.A, O = F.O.clone().multiplyScalar(0.876).addScaledVector(F.B, 0.482), B = A.clone().cross(O).normalize(), p = F.p.clone().addScaledVector(F.B, -0.004), HB = 0.0175, R = 0.0105, K = 0.024;
    const ring = fillet([[0.1010, 0.0225], [0.0930, 0.0790], [-0.0560, 0.0800], [-0.1090, 0.0190]], [0.030, 0.026, 0.026, 0.012], 7), sr = sdf([ring]), so = sdf([fillet([[0.1580, -0.035], [0.1440, 0.0320], [0.1180, 0.0935], [-0.0560, 0.0935], [-0.1180, 0.0340], [-0.1380, -0.035]], [0.01, 0.03, 0.028, 0.030, 0.03, 0.01], 7)]);
    if (!handleGeo) {
      const T = []; rows.forEach((r, i) => { if (Math.hypot(r[9][0] - p.x, r[9][1] - p.y) > 0.27 || i < 2 || i > rows.length - 3) return; for (let j = 0; j < 19; j++) { const a = V(rows[i + 2][j]).sub(V(rows[i - 2][j])), b = V(r[Math.min(18, j + 1)]).sub(V(r[Math.max(0, j - 1)])), n = b.cross(a).normalize(), q = V(r[j]).sub(p); if (n.dot(O) < 0) n.negate(); T.push(q.dot(A), q.dot(O), q.dot(B), n.dot(A), n.dot(O), n.dot(B)); } });
      // height over the trim: planes through its points, the nearest ones weighing most, all within 8 mm alike, so that it has neither steps nor ripples
      const trim = (a, o, b) => { let w = 0, d = 0; for (let i = 0; i < T.length; i += 6) { const x = a - T[i], y = o - T[i + 1], z = b - T[i + 2], e = x * x + y * y + z * z; if (e > 0.004) continue; const k = 1 / (e + 6e-5) ** 3; w += k; d += k * (x * T[i + 3] + y * T[i + 4] + z * T[i + 5]); } return w ? d / w : 0.06; };
      const wing = (a, o, b) => { const x = Math.max(-so(a, o), sr(a, o) - 0.0095) + R, y = Math.abs(b) - HB + R; return Math.min(Math.max(x, y), 0) + Math.hypot(Math.max(x, 0), Math.max(y, 0)) - R; };
      const join = (sink) => (a, o, b) => { const y = wing(a, o, b); if (y > 0.05) return 0.02; const x = trim(a, o, b) + sink * ss(K * 0.45, K, y), h = Math.max(0, K - Math.abs(x - y)); return Math.min(x, y) - h * h / (4 * K); };      // its rim sinks a little into the trim; the light does not see that, so no line shows where the two meet
      handleGeo = blob(join(0.0014), [-0.175, -0.040, -0.046], [0.186, 0.106, 0.046], 0.0066, (a, o, b) => wing(a, o, b) < K && trim(a, o, b) > -0.004, join(0));
    }
    const w = new THREE.Mesh(handleGeo, pillarTrim), I = new THREE.Matrix4().makeBasis(A, O, B); if (I.determinant() < 0) { w.geometry = handleGeo.clone(); const ix = w.geometry.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; }
    w.geometry = w.geometry.clone().applyMatrix4(I.setPosition(p)); w.name = 'grabHandle'; w.castShadow = w.receiveShadow = true; root.add(w);
    const line = dense(ring, 0.016, true); for (const g of [1, -1]) root.add(Object.assign(new THREE.Mesh(bead(line.map(([a, o]) => { const q = p.clone().addScaledVector(A, a).addScaledVector(O, o).addScaledVector(B, g * (HB - 0.0001)); return [q.x, q.y, -q.z]; }), 0.0007, { seg: 5, per: 1, closed: true }), PM.pocket()), { name: 'grabHandleInlay' }));
  }
  // tweeter: a round mesh, 57 mm across, let into the trim just below the handle (5488, 5490, 7664)
  {
    const tw = new THREE.Group(); tw.name = 'tweeter'; tw.position.set(...TW); tw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(TN).normalize()); root.add(tw);
    const o = new THREE.Mesh(new THREE.LatheGeometry([[0.0285, -0.0160], [0.0340, -0.0060], [0.0318, -0.0006], [0.0306, 0.0004], [0.0296, 0.0001], [0.0291, -0.0014]].map(([r, z]) => new THREE.Vector2(r, z)), 36), pillarTrim); o.geometry.rotateX(Math.PI / 2); o.name = 'tweeterRim'; o.castShadow = o.receiveShadow = true; tw.add(o);
    const gr = labelMesh(label('tweeterR', 220, 220, (k, W, H) => { k.beginPath(); k.arc(W / 2, H / 2, W / 2 - 2, 0, 7); k.clip(); k.fillStyle = '#1b1c1e'; k.fillRect(0, 0, W, H); k.fillStyle = '#54565a'; for (let y = 2; y < H; y += 9) for (let x = (y % 18) / 2; x < W; x += 9) k.fillRect(x, y, 5.4, 5.4); }), 0.0585, 0.0585); gr.position.z = -0.0006; gr.name = 'tweeterGrille'; tw.add(gr);
  }
  return S.filter((_, i) => !line[i].extra);
}

export function buildApertures(root, cab, mats) {
  const jamb = TM.jamb(), black = PM.upper(), rubber = PM.pocket(), floorY = D.rideHeight.cabFloor, y0 = D.doorBotY, trim = mats.pillarTrim, out = {};
  const X0 = D.cabBackX + 0.045, X1 = D.fenderRearX + 0.02, FX = D.frontDoor[1], BP = D.bPillarX, CX = D.rearDoor[0], K = D.cabHalfW - 1.0;
  for (const s of [1, -1]) {
    const g = new THREE.Group(); g.name = 'doorOpening_' + (s > 0 ? 'R' : 'L'); if (s < 0) g.scale.z = -1; root.add(g);
    const put = (geo, m, name, cast = true) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    const S = pillarTrims(g, cab, mats);

    // ---- sill: scuff plate with ribs across it, in one piece with the kick panel, a narrow strip below the dash's tan end piece (5491: 9 cm of plate, no paint to be seen from inside)
    {
      const L = s < 0, FO = L ? FOOT.L - 0.012 : FOOT.R, FI = L ? FOOT.L : 0.994, zK = L ? 0.7710 : 0.6970, xF = 3.7150, zF = (L ? wallN.L : wallN.R)(xF) - 0.0020, rows = [], row = (O, I, t) => {      // from the seal to the footwell; `t`: 0 upright kick panel, 1 level sill
        const o = (dx, dy, dz) => [O[0] + dx * (1 - t), O[1] - dy * t, O[2] + lerp(dz, dz * 0.65, t)], q = [o(0.0060, 0.0200, 0.0100), o(0.0035, 0.0080, 0.0095), o(0.0010, 0.0030, 0.0060)]; for (const f of [0, 0.06, 0.16, 0.34, 0.5, 0.66, 0.84, 0.94, 1]) { const x = lerp(O[0], I[0], f), z = lerp(O[2], I[2], f); q.push([x, Math.max(lerp(O[1], I[1], 1 - (1 - f) ** (1 + 1.2 * Math.min(1, 4 * t * (1 - t)))), x > 3.1 && z < 0.775 ? carpetAt(x, z, L) + 0.0012 : 0), z]); }      // hollow where it turns up out of the sill, so that the liner's corner lies on it
        const e = (I[2] - zF) * (1 - t); q.push([I[0] + 0.0035 * (1 - t), I[1] - 0.004 * t, I[2] - 0.0010 - e * 0.22], [I[0] + 0.012 * (1 - t), I[1] - 0.010 * t, I[2] - 0.0020 - e * 0.42], [lerp(xF, I[0], t), I[1] - 0.016 * t, lerp(zF, I[2] - 0.0045, t)]); rows.push(q); };      // round the corner and forward along the side wall (footwell.js)
      // it goes up behind the foot of the dash and joins it there without a gap; the passenger's reaches 12 cm into the footwell (7874), the driver's 5 (5490)
      for (const [dy, dx] of [[0.048, 0.0085], [0.0065, 0.0085], [-0.0015, 0.0012], [-0.012, 0]]) row([3.6605 + dx, FO + dy, 0.8030], [3.6650 + dx, L ? FI + dy : FI + Math.min(dy, 0.006), zK], 0);
      for (const f of [0.2, 0.5, 0.8, 1]) { const y = lerp(FO - 0.012, 0.925, f); row([lerp(3.6605, 3.6525, f), y, lerp(0.8030, 0.8135, f)], [3.6650, y, zK], 0); }
      const foot = mono([[3.500, 0.7620], [3.540, 0.7450], [3.556, 0.7265], [3.567, 0.7160], [3.608, 0.7000], [3.655, 0.6885]]);      // the passenger's inner edge at the floor: just under the liner's
      for (let i = 1; i <= 9; i++) { const u = (i / 9) * Math.PI / 2, k = Math.sin(u), c = Math.cos(u), x = 3.5525 + 0.100 * c, r = Math.min(1, k / 0.60), q = Math.max(0, k - 0.60) / 0.40, X = lerp(3.655, 3.500, q); row([x, floorY + 0.0150 + 0.110 * (1 - k), plateZ(x)], L ? [3.440 + 0.225 * c, floorY + 0.0135 + 0.1115 * (1 - k), lerp(zK, 0.7630, ss(0, 0.8, k))] : k < 0.60 ? [lerp(3.6650, 3.655, r * r), lerp(0.925, floorY + 0.0140, r), lerp(zK, foot(3.655), r)] : [X, floorY + 0.0135, foot(X)], k ** 2); }
      for (const [x, i, z] of [[3.500, L ? 3.410 : 3.460, L ? 0.762 : 0.764], [3.460, L ? 3.385 : 3.425, 0.762], [3.430, L ? 3.365 : 3.395, 0.762], [3.400, L ? 3.350 : 3.370, 0.762], [3.350, 3.330, 0.762], [3.300, 3.300, 0.762], ...[3.10, BP + 0.02, 2.30, X0].map((v) => [v, v, 0.762])]) row([x, floorY + 0.0150, plateZ(x)], [i, floorY + 0.0135, z], 1);
      put(webOut(rows, [-0.3, 1, -0.6]), black, 'scuffPlate');
      for (const [a, b] of [[CX + 0.16, BP - 0.10], [2.72, 3.3586]]) for (let x = b; x > a; x -= 0.045) { put(ribGeo, black, 'scuffRib', false).position.set(x, floorY + 0.0142, 0.8230); }
      // the painted step down to the rocker outside the seal; it stays clear of the door's trim
      const step = (z) => [[z - 0.012, 0.8060], [z + 0.0020, 0.7930], [Math.max(z + 0.0050, 0.8870), 0.7900], [0.8890, 0.7850], [0.8890, 0.660], [0.8960, 0.636], [0.9000, 0.618], [0.9080, 0.606], [0.9085, 0.575]].flatMap(([a, y], i, P) => { const e = (q) => { const l = Math.hypot(q[0] - a, q[1] - y), f = Math.min(0.002, l * 0.3) / l; return [a + (q[0] - a) * f, y + (q[1] - y) * f]; }; return [...(i ? [e(P[i - 1])] : []), [a, y], ...(i < P.length - 1 ? [e(P[i + 1])] : [])]; });
      put(webOut([X0, 3.30, 3.40, 3.46, 3.525, 3.60, 3.64, 3.6525, X1].map((x) => step(plateZ(x)).map(([z, y]) => [x, y, z])), [0, 0, 1]), jamb, 'sillPainted');
    }

    // ---- painted posts ahead of, between and behind the doors, up to the roof; they lean in with the body and stay behind the trims
    const lean = (z, y) => Math.min(z + K, skinY(y) - (1 - z)), post = (xa, xb, ya, yb, zi, zo, name, behind = 0) => {
      const n = 14, r = 0.010, rows = Array.from({ length: n + 1 }, (_, i) => { const y = lerp(ya, yb, i / n), b = lean(zo, y), a = Math.min(b - 0.02, behind ? Math.max(lean(zi, y), trimZ(y) + behind) : lean(zi, y)); return [[xa, y, a], [xa, y, b - r], [xa + r * 0.3, y, b - r * 0.3], [xa + r, y, b], [xb - r, y, b], [xb - r * 0.3, y, b - r * 0.3], [xb, y, b - r], [xb, y, a], [xb - r, y, a - r * 0.4], [xa + r, y, a - r * 0.4], [xa, y, a]]; });
      const o = web(rows, jamb, name, () => [0, 0, 0]); g.add(o); return o;
    };
    post(FX - 0.092, FX + 0.055, y0 + 0.02, 1.300, 0.872, 0.936, 'hingePost'); post(BP - 0.066, BP + 0.014, y0 + 0.02, 1.940, 0.872, 0.936, 'bPost', 0.030); post(X0 - 0.01, CX + 0.016, y0 + 0.02, beltAt(CX) + 0.01, 0.872, 0.936, 'latchPost', 0.030);

    // ---- pillar trims: one moulding from the sill up under the headliner, edges rolled over to the seals, flaring where it meets the rail
    const mould = (xa, xb, name, flare) => {                       // xa(y), xb(y): rear and front edge
      const ys = [floorY + 0.004, 0.86, 0.95, 1.05, 1.15, 1.25, 1.34, 1.39, 1.42, 1.4315, 1.4325, 1.4345, 1.4355, 1.46, 1.52, 1.60, 1.70, 1.80, 1.86, 1.89, 1.915, 1.935, 1.950, 1.962, 1.975];
      for (const part of [ys.slice(0, 11), ys.slice(10)]) put(webOut(part.map((y) => { const t = Math.max(0, (y - 1.875) / 0.100), k = 0.065 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, t) ** 2))), a = xa(y) - flare[0] * k, b = xb(y) + flare[1] * k, z = trimZ(y) + (y > 1.4320 && y < 1.4350 ? 0.0022 : 0), w = b - a, u = [[0, 0.036], [0.0005, 0.012], [0.004, 0.0045], [0.012, 0.0008], [0.026, -0.0012]], q = [0.30, 0.5, 0.70].map((f) => [w * f, -0.0020]); return [...u.map(([d, n]) => [a + d, y, z + n]), ...q.map(([d, n]) => [a + d, y, z + n]), ...u.slice().reverse().map(([d, n]) => [b - d, y, z + n])]; }), [0, 0, -1]), trim, name);      // two pieces, parted in the joint line at the belt
    };
    mould(() => BP - 0.130, () => BP + 0.0535, 'bPillarTrim', [1, 1]); mould((y) => Math.min(1.545, 1.462 + 0.142 * Math.max(0, y - 1.465)), () => CX + 0.008, 'cPillarTrim', [0, 1]);

    // ---- the rubber seal: a round bulb in one closed loop round each opening, with a flat lip on the pillars that reaches back to the paint
    const loop = (side1, top, side2, r) => { const P = [...side1, ...top, ...side2]; put(bead(P.map(([x, y, z]) => [x, y, -z]), r, { seg: 8, per: 1, closed: true, tension: 0.5 }), rubber, 'openingSeal'); };
    const up = (x, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(a, b, i / n); return [x, y, trimZ(y) + 0.0165]; }), arc = (cx, cy, r, a0, a1, zf, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n), y = cy + r * Math.sin(a); return [cx + r * Math.cos(a), y, zf(i / n, y)]; }), H = Math.PI / 2, ys = floorY + 0.0020, zs = 0.8875;
    const run = S.filter((q) => q.cx > 2.735).map((q) => { const z = skinY(q.y, q.cx) - (q.d - 0.004) * Math.cos(D.tumble); return [q.x, q.y - (q.d - 0.004) * Math.sin(D.tumble), z]; }).filter((p) => p[1] > 1.26), xB = BP + 0.0630, zt = (y) => trimZ(y) + 0.0165, z1 = run[run.length - 1];   // from the hinge side up and back to the B-pillar
    loop([...arc(xB + 0.05, ys + 0.05, 0.05, Math.PI * 1.5, Math.PI, (t) => lerp(zs, zt(0.87), t ** 0.6)), ...up(xB, 0.92, 1.86, 12)],
      [...arc(xB + 0.062, z1[1] - 0.062, 0.062, Math.PI, H, (t, y) => lerp(zt(y), z1[2], t)).slice(1), ...run.slice().reverse().filter((_, i) => i % 2 === 0)],
      [[HX, 1.20, 0.8205], [HX, 1.10, 0.8205], [HX, 1.00, 0.8205], ...arc(HX - 0.105, ys + 0.117, 0.105, 0, -H, () => 0, 8).map(([x, y]) => [x, y - 0.012 * ss(3.657, 3.552, x), plateZ(x - 0.0045) + 0.0070]), [3.50, ys, plateZ(3.50) + 0.007], [3.46, ys, plateZ(3.46) + 0.007], [3.40, ys, zs - 0.003], [3.10, ys, zs], [2.85, ys, zs]], 0.0088);
    const rc = offPath(GHO.rear.cut.filter((p) => p[0] < 2.36), 1).map((q, i) => { const c = GHO.rear.cut.filter((p) => p[0] < 2.36)[i]; return [c[0] + (q[0] - c[0]) * 0.016, c[1] + (q[1] - c[1]) * 0.016]; }).filter((p) => p[1] > 1.50), xR = BP - 0.1395, y9 = rc[0][1], zr = (y) => skinY(y) - 0.043 * Math.cos(D.tumble), xC = rc[rc.length - 1][0];
    loop([...arc(xR - 0.05, ys + 0.05, 0.05, -H, 0, (t) => lerp(zs, zt(0.87), t ** 0.6)), ...up(xR, 0.92, 1.86, 12)], [...arc(xR - 0.062, y9 - 0.062, 0.062, 0, H, (t, y) => lerp(zt(y), zr(y9), t)).slice(1), ...rc.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, lerp(zt(y), zr(y), ss(1.60, 1.90, y))])],
      [...up(xC, 1.44, 0.92, 7), ...arc(xC + 0.05, ys + 0.05, 0.05, Math.PI, Math.PI * 1.5, (t) => lerp(zs, zt(0.87), (1 - t) ** 0.6)), [1.90, ys, zs], [2.20, ys, zs]], 0.0088);
    for (const [x, d] of [[xB - 0.003, -1], [xR + 0.003, 1], [CX + 0.012, -1]]) put(webOut([0.80, 0.95, 1.10, 1.25, 1.35, 1.43, 1.46, 1.60, 1.75, 1.90, 1.955].map((y) => { const z = zt(y), b = Math.max(z + 0.012, lean(0.900, y)); return [[x, y, z - 0.006], [x + d * 0.004, y, z + 0.006], [x + d * 0.030, y, lerp(z + 0.008, b, 0.5)], [x + d * 0.062, y, b]]; }), [0, 0, 1]), rubber, 'sealLip');

    // on the B-pillar too: a second bead in front of the first closes the slit up to the door's panel (5488, 7874)
    put(webOut([0.865, 0.885, 0.91, 0.94, 1.05, 1.20, 1.35, 1.43, 1.46, 1.60, 1.75, 1.84, 1.87, 1.90].map((y) => { const k = ss(0.862, 0.935, y) * ss(1.905, 1.845, y), z = zt(y); return [[0.0060, -0.0020], [0.0076, -0.0046], [0.0105, -0.0064], [0.0140, -0.0066], [0.0170, -0.0049], [0.0188, -0.0016], [0.0194, 0.0040], [0.0194, 0.0130]].map(([d, n]) => [xB + d * lerp(0.6, 1, k), y, z + lerp(0.006, n, k)]); }), [0, 0, -1]), rubber, 'sealLip');
    // ahead of the front door the rubber is twice as wide: a second, flatter bead outside the first, up to the painted post (5491, 7874)
    { const P = [0.850, 0.90, 1.00, 1.10, 1.20].map((y) => [HX + 0.004 - 0.35 * Math.max(0, 0.925 - y), y, plateZ(HX - 0.0045 - 0.10 * Math.max(0, 0.925 - y)) + 0.007, 1]); for (const q of run) if (q[1] < 1.66 && q[0] > 3.4) P.push([q[0] + 0.004, q[1], q[2] - 0.0005, lerp(1, 0.55, ss(1.45, 1.66, q[1]))]); P.sort((a, b) => a[1] - b[1]);
      put(webOut(P.map(([x, y, z, k]) => [[0, 0.004], [-0.0015, 0.0085], [-0.0030, 0.0130], [-0.0036, 0.0170], [-0.0024, 0.0215], [0.0010, 0.0250], [0.0060, 0.0270], [0.0160, 0.0300]].map(([a, b]) => [x + a, y + (k < 1 ? 0.004 * (1 - k) : 0), z + b * k])), [-1, 0, 0]), rubber, 'sealLip'); }

    if (s < 0) {                                                  // hood release: a pull in a pocket of the driver's kick panel (5490, 5491)
      const h = new THREE.Group(); h.name = 'hoodRelease'; h.position.set(3.6582, 0.8850, 0.7905); h.rotation.y = -Math.PI / 2 - 0.247; g.add(h);
      const pk = slab(tile(0.0350, 0.0640, 0.005), 0.004, 0.0010, rubber, 1); pk.position.z = 0.0012; pk.name = 'hoodReleasePocket'; h.add(pk);
      const lv = slab(tile(0.0290, 0.0540, 0.005), 0.010, 0.0028, PM.lever(), 2); lv.position.set(0, -0.002, 0.0075); lv.rotation.x = -0.12; lv.name = 'hoodReleaseLever'; h.add(lv); out.hoodRelease = h;
    }
  }
  return out;
}
/** grid of points as a skin facing roughly along `dir` */
function webOut(rows, dir) { const m = web(rows, null, '', () => dir); return m.geometry; }
