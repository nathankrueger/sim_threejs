// Door openings: what you see of the body with a door open (photos 5490, 5491, 7874): a black ribbed scuff plate over the sill that
// climbs in one piece into the kick panel ahead of the front door, painted posts, one moulded trim on each of the B- and C-pillars from
// the headliner to the sill, and a rubber seal running unbroken round each opening: it hides where the paint begins. Along the
// windshield: the padded A-pillar trims with the grab handle moulded into them and the tweeter let in below it (5488, 7874), and the
// soft rails over the doors. Built right-hand side, mirrored for the left. Not in any photo, so inferred: the sill of the rear doors.
import * as THREE from 'three';
import { D, beltAt, GHO, ghZ, offPath, skinY } from './dims.js';
import { TM } from './mats.js';
import { rbox } from '../core/geom.js';
import { PM } from './doorpanel.js';
import { bead, dense, fillet, lerp, sdf, ss } from './sculpt.js';
import { headY } from './overhead.js';
import { slab } from './body-cab.js';
import { roundedRectShape } from '../core/geom.js';
import { label, labelMesh } from './dash-kit.js';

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

/** Skin of the solid f(x, y, z) < 0 inside a box, about `h` between its points (surface nets); `keep(p)`: which of it is wanted. For shapes that flow into each other. */
function blob(f, lo, hi, h, keep) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), id = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const V = new Map(), pos = [], idx = [], C = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2]), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { const v = C.map(([a, b, c]) => F[id(i + a, j + b, k + c)]); let m = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); m++; } if (m) { V.set(id(i, j, k), pos.length / 3); pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h); } }
  const ok = []; for (let i = 0; i < pos.length; i += 3) ok.push(keep(pos[i], pos[i + 1], pos[i + 2]));
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = F[id(i, j, k)]; for (const [q, u, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = F[id(i + q[0], j + q[1], k + q[2])]; if ((a < 0) === (b < 0)) continue; const c = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([s, t]) => V.get(id(i - s * u[0] - t * w[0], j - s * u[1] - t * w[1], k - s * u[2] - t * w[2]))); if (c.some((x) => x === undefined) || !c.some((x) => ok[x])) continue; if (a < 0) idx.push(c[0], c[1], c[2], c[0], c[2], c[3]); else idx.push(c[0], c[2], c[1], c[0], c[3], c[2]); } }
  const e = 0.0006, nor = []; for (let i = 0; i < pos.length; i += 3) { const p = pos.slice(i, i + 3), g = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return f(...a) - f(...b); }), l = Math.hypot(...g) || 1; nor.push(...g.map((v) => v / l)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}
/** cabin face of the B- and C-pillar trims at height y: parallel to the glass above the belt, upright below it */
const trimZ = (y) => Math.min(0.8015, ghZ(y) - 0.077);
const HX = 3.657, SILL = [0.8175, 0.8305];                        // seal ahead of the front door; seal on the sill (height, distance from the middle)

/**
 * One padded trim from the dash end up the A-pillar and back over both doors. It starts at the opening's rubber seal, rounds
 * over into the cabin and ends behind the windshield's black border (pillar) or under the headliner (rail).
 */
function pillarTrims(root, cab, { pillarTrim, headliner }) {
  const SN = Math.sin(Math.atan(Math.tan(D.tumble))), CS = Math.cos(D.tumble), at = (x, y, d) => [x, y - d * SN, skinY(y) - d * CS];   // d behind the painted skin
  const FX = D.frontDoor[1], line = dense([[FX, 1.24], ...GHO.front.cut.slice().reverse(), ...GHO.rear.cut.filter((p) => p[0] > 1.74), [1.545, 1.967]], 0.014), inw = offPath(line, 1);
  // ahead of the front door the seal draws back 10 cm to the hinge post and sits deeper (5491)
  const S = line.map(([x, y], i) => { const h = x > 3.4 ? ss(1.64, 1.45, y) : 0, e = lerp(0.012, 0.098, h), ux = inw[i][0] - x, uy = inw[i][1] - y; return { x: x + ux * e, y: y + uy * e, d: lerp(0.047, (skinY(y) - 0.8200) / CS, h), h, cx: x, cy: y, ux, uy }; });
  const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const i0 = line.findIndex((p) => p[1] > 1.45), i1 = line.findIndex((p) => p[0] < 3.12), mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
  const glass = (v) => { const p = cab.wsPoint(1, v, 0.007); return [p[0], p[1] - 0.003, p[2] - 0.022]; }, W0 = glass(0.02);
  const inner = (i) => {                                         // where the trim ends: along the glass, then along the headliner
    const x = line[i][0]; if (i < i0) return [W0[0], W0[1] - (1.45 - line[i][1]), W0[2]];
    const g = glass(lerp(0.02, 0.985, Math.min(1, (len[i] - len[i0]) / (len[i1] - len[i0])))); if (x > 3.40) return g;
    const X = Math.max(1.53, x); return mix3([x, g[1] - 0.012, g[2]], [X, headY(X, 0.585) - 0.0015, 0.585], ss(3.40, 3.27, x));
  };
  const rows = S.map((q, i) => {
    const w = inner(i), r = ss(3.42, 3.27, line[i][0]), a0 = at(q.x, q.y, q.d), a1 = at(q.x + q.ux * lerp(0.001, 0.010, r), q.y + q.uy * lerp(0.001, 0.010, r), q.d + 0.036), a2 = mix3([w[0] - 0.034, w[1] - 0.026, w[2] - 0.006], [w[0], w[1] - 0.012, w[2] + 0.030], r);
    const pts = Array.from({ length: 19 }, (_, j) => { const t = j / 18, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((k) => c[0] * a0[k] + c[1] * a1[k] + c[2] * a2[k] + c[3] * w[k]); });
    const q2 = ss(3.40, 3.29, line[i][0]), tail = (a, b) => w.map((v, k) => v + lerp(a[k], b[k], q2));   // the last two: closing up to 1 mm short of the glass, or up behind the headliner
    return [...pts, tail([0.0014, 0.0025, 0], [0.004, 0.012, -0.002]), tail([0.0025, 0.0044, 0], [0.008, 0.024, -0.003])];
  });
  const seam = line.findIndex((p) => p[0] < 3.26), inside = () => [-0.6, -0.2, -0.7];
  root.add(web(rows.slice(0, seam + 1), pillarTrim, 'aPillarTrim', inside));
  root.add(web(rows.slice(seam).map((r) => r.map(([x, y, z], j) => { const k = Math.min(1, j / 3) * 0.0015; return [x, y - k * 0.5, z - k * 0.8]; })), headliner, 'roofRailTrim', inside));   // the headliner laps over the pillar trim
  root.add(web([seam, seam + 1].map((i) => rows[i].map(([x, y, z]) => [x + (i === seam ? 0.0004 : 0), y - 0.0002, z - 0.0002])), PM.pocket(), 'aPillarTrimSeam', inside));
  // painted hinge face between the shut line and the seal, ahead of the front door
  const hf = S.filter((q) => q.h > 0); root.add(web(hf.map((q) => [at(q.cx - q.ux * 0.002, q.cy - q.uy * 0.002, 0.028), at(q.cx - q.ux * 0.0015, q.cy - q.uy * 0.0015, 0.060), at(q.cx + q.ux * 0.001, q.cy + q.uy * 0.001, Math.min(q.d, 0.084)), at(lerp(q.cx, q.x, 0.55), lerp(q.cy, q.y, 0.55), lerp(0.047, 0.092, q.h)), at(q.x, q.y, q.d)]), TM.paint(), 'hingeFace', () => [0, 0, 1]));

  // ---- a frame on the trim: point, along the pillar (up), out into the cabin, across
  const V = (p) => new THREE.Vector3(...p), spot = (f, w) => {
    const L = len[i0] + (len[i1] - len[i0]) * f; let i = i0; while (len[i + 1] < L) i++; const k = (L - len[i]) / (len[i + 1] - len[i]), P = (o, u) => { const a = rows[i + o], t = u * 18, j = Math.min(17, Math.floor(t)); return V(mix3(mix3(a[j], a[j + 1], t - j), mix3(rows[i + o + 1][j], rows[i + o + 1][j + 1], t - j), k)); };
    const p = P(0, w), A = P(4, w).sub(P(-4, w)).normalize(), c = P(0, Math.min(1, w + 0.08)).sub(P(0, Math.max(0, w - 0.08))), O = c.cross(A).normalize(); if (O.x > 0) O.negate(); return { p, A, O, B: A.clone().cross(O).normalize() };
  };
  // grab handle: a flat-sided loop that flows out of the trim with wide roots, a fine parting line round its opening (5488, 7874: ends near (3.385, 1.755) and (3.50, 1.615))
  {
    let f = 0.4; for (let t = 0.25, m = 9; t < 0.70; t += 0.01) { const { p } = spot(t, 0.42), d = Math.hypot(p.x - 3.4425, p.y - 1.685); if (d < m) { m = d; f = t; } }
    const { p, A, O, B } = spot(f, 0.42), P2 = fillet([[-0.106, -0.014], [0.100, -0.014], [0.080, 0.0540], [-0.078, 0.0540]], [0.022, 0.022, 0.026, 0.026], 7), sd = sdf([P2]), HI = 0.0125, HB = 0.0190;
    if (!handleGeo) {
      const T = []; rows.forEach((r, i) => { if (Math.hypot(r[9][0] - p.x, r[9][1] - p.y) > 0.24 || i < 2 || i > rows.length - 3) return; for (let j = 0; j < 19; j += 1) { const a = V(rows[i + 2][j]).sub(V(rows[i - 2][j])), b = V(r[Math.min(18, j + 1)]).sub(V(r[Math.max(0, j - 1)])), n = b.cross(a).normalize(), q = V(r[j]).sub(p); if (n.dot(O) < 0) n.negate(); T.push(q.dot(A), q.dot(O), q.dot(B), n.dot(A), n.dot(O), n.dot(B)); } });
      const trim = (a, o, b) => { let m = 9, d = 0; for (let i = 0; i < T.length; i += 6) { const x = a - T[i], y = o - T[i + 1], z = b - T[i + 2], e = x * x + y * y + z * z; if (e < m) { m = e; d = x * T[i + 3] + y * T[i + 4] + z * T[i + 5]; } } return d; }, loop = (a, o, b) => (Math.hypot(sd(a, o) / HI, b / HB) - 1) * HI, K = 0.030;
      handleGeo = blob((a, o, b) => { const x = trim(a, o, b), y = loop(a, o, b), h = Math.max(0, K - Math.abs(x - y)); return Math.min(x, y) - h * h / (4 * K) - 0.0004; }, [-0.170, -0.034, -0.062], [0.165, 0.080, 0.062], 0.0058, (a, o, b) => loop(a, o, b) < K * 1.02 && trim(a, o, b) > -0.004);
    }
    const w = new THREE.Mesh(handleGeo, pillarTrim), I = new THREE.Matrix4().makeBasis(A, O, B); if (I.determinant() < 0) { w.geometry = handleGeo.clone(); const ix = w.geometry.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; }
    w.geometry = w.geometry.clone().applyMatrix4(I.setPosition(p)); w.name = 'grabHandle'; w.castShadow = w.receiveShadow = true; root.add(w);
    const ring = dense(P2, 0.010, true).map((q, i, R) => { const a = R[(i - 1 + R.length) % R.length], b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * 0.0045, q[1] + (b[0] - a[0]) / l * 0.0045]; });
    for (const g of [1, -1]) root.add(Object.assign(new THREE.Mesh(bead(ring.map(([a, o]) => { const q = p.clone().addScaledVector(A, a).addScaledVector(O, o).addScaledVector(B, g * HB * 0.935); return [q.x, q.y, -q.z]; }), 0.0007, { seg: 5, per: 1, closed: true }), PM.pocket()), { name: 'grabHandleInlay' }));
  }
  // tweeter: a round mesh let into the trim just below the handle, facing the seats (5488, 5490, 7664)
  {
    let b = null, m = 9; for (let f = 0; f < 0.32; f += 0.01) for (let w = 0.30; w < 0.9; w += 0.05) { const q = spot(f, w), d = Math.hypot(q.p.x - 3.600, q.p.y - 1.573, (q.p.z - 0.725) * 0.6); if (d < m) { m = d; b = q; } }
    const { p, O } = b, tw = new THREE.Group(); tw.name = 'tweeter'; tw.position.copy(p).addScaledVector(O, 0.0030); tw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), O.clone().add(new THREE.Vector3(-0.12, 0, -0.10)).normalize()); root.add(tw);
    const o = new THREE.Mesh(new THREE.LatheGeometry([[0.0440, -0.026], [0.0395, -0.004], [0.0378, 0.0006], [0.0362, 0.0016], [0.0348, 0.0010]].map(([r, z]) => new THREE.Vector2(r, z)), 40), pillarTrim); o.geometry.rotateX(Math.PI / 2); o.name = 'tweeterRim'; o.castShadow = o.receiveShadow = true; tw.add(o);
    const gr = labelMesh(label('tweeterR', 220, 220, (k, W, H) => { k.beginPath(); k.arc(W / 2, H / 2, W / 2 - 2, 0, 7); k.clip(); k.fillStyle = '#17181a'; k.fillRect(0, 0, W, H); k.fillStyle = '#75777b'; for (let y = 2; y < H; y += 9) for (let x = (y % 18) / 2; x < W; x += 9) k.fillRect(x, y, 5.4, 5.4); }), 0.0710, 0.0710); gr.position.z = 0.0011; gr.name = 'tweeterGrille'; tw.add(gr);
  }
  return S;
}

export function buildApertures(root, cab, mats) {
  const paint = TM.paint(), black = PM.upper(), rubber = PM.pocket(), floorY = D.rideHeight.cabFloor, y0 = D.doorBotY, trim = mats.pillarTrim, out = {};
  const X0 = D.cabBackX + 0.045, X1 = D.fenderRearX + 0.02, FX = D.frontDoor[1], BP = D.bPillarX, CX = D.rearDoor[0], K = D.cabHalfW - 1.0;
  for (const s of [1, -1]) {
    const g = new THREE.Group(); g.name = 'doorOpening_' + (s > 0 ? 'R' : 'L'); if (s < 0) g.scale.z = -1; root.add(g);
    const put = (geo, m, name, cast = true) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    const S = pillarTrims(g, cab, mats);

    // ---- sill: scuff plate with ribs across it, in one piece with the kick panel; painted step down to the rocker outside the seal
    const XK = 3.548, R = 0.100, side = [], zi = 0.762, zo = 0.8245;     // where the plate begins to climb, and how tightly
    for (const y of [1.080, 1.050, 1.020, 0.985, 0.950]) side.push([[HX - 0.008, y, 0.8135], [3.448, y + 0.012, 0.8060]]);
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2, k = Math.sin(a), c = Math.cos(a); side.push([[XK + (R + 0.001) * c, floorY + 0.0165 + R * (1 - k), lerp(0.8135, zo, k ** 2)], [lerp(3.448, 3.430, k), floorY + 0.0130 + 0.090 * (1 - k), lerp(0.8060, zi, k ** 1.5)]]); }
    const plate = side.map(([b, i], n) => { const t = Math.max(0, n - 4) / 8, r = [], v = 0.006; r.push([lerp(b[0] + 0.004, b[0], t), b[1] - 0.010 * t, b[2] + 0.012 - 0.008 * t]); for (const q of [0, 0.04, 0.12, 0.3, 0.5, 0.7, 0.88, 0.96, 1]) r.push([lerp(b[0], i[0], q), lerp(b[1], i[1], q) - 0.004 * t * (q === 0 ? 1 : 0) + v * Math.sin(Math.PI * q) * (t > 0 && t < 1 ? -1 : 0), lerp(b[2], i[2], q)]); r.push([i[0] - 0.003 * (1 - t), i[1] - 0.006 * t, i[2] + 0.006 * (1 - t)], [i[0] - 0.003 * (1 - t), i[1] - 0.012 * t, i[2] + 0.055 * (1 - t)]); return r; });
    const last = plate[plate.length - 1]; for (const x of [3.35, 3.20, BP + 0.02, 2.30, X0]) plate.push(last.map((p) => [x + (p[0] - last[0][0]) * 0, p[1], p[2]]));
    put(webOut(plate, [-0.3, 1, -0.6]), black, 'scuffPlate');
    for (const [a, b] of [[CX + 0.16, BP - 0.10], [2.72, 3.37]]) for (let x = b; x > a; x -= 0.045) { const o = put(new THREE.BoxGeometry(0.0034, 0.0030, 0.0450), black, 'scuffRib', false); o.position.set(x, floorY + 0.0162, 0.7925); }
    g.add(runX([[0.8330, floorY + 0.0120], [0.8380, floorY + 0.0040], [0.8380, 0.700], [0.8400, 0.672], [0.8520, 0.652], [0.8820, 0.636], [0.9250, 0.618], [0.9360, 0.606], [0.9365, 0.575]].map(([z, y], i) => [i < 3 ? z - 0.004 : z + K, y]), X0, X1, paint, 'sillPainted'));

    // ---- painted posts ahead of, between and behind the doors, up to the roof; they lean in with the body and stay behind the trims
    const lean = (z, y) => Math.min(z + K, skinY(y) - (1 - z)), post = (xa, xb, ya, yb, zi, zo, name, behind = 0) => {
      const n = 14, r = 0.010, rows = Array.from({ length: n + 1 }, (_, i) => { const y = lerp(ya, yb, i / n), b = lean(zo, y), a = Math.min(b - 0.02, behind ? Math.max(lean(zi, y), trimZ(y) + behind) : lean(zi, y)); return [[xa, y, a], [xa, y, b - r], [xa + r * 0.3, y, b - r * 0.3], [xa + r, y, b], [xb - r, y, b], [xb - r * 0.3, y, b - r * 0.3], [xb, y, b - r], [xb, y, a], [xb - r, y, a - r * 0.4], [xa + r, y, a - r * 0.4], [xa, y, a]]; });
      const o = web(rows, paint, name, () => [0, 0, 0]); g.add(o); return o;
    };
    post(FX - 0.092, FX + 0.055, y0 + 0.02, 1.300, 0.872, 0.936, 'hingePost'); post(BP - 0.066, BP + 0.014, y0 + 0.02, 1.940, 0.872, 0.936, 'bPost', 0.030); post(X0 - 0.01, CX + 0.016, y0 + 0.02, beltAt(CX) + 0.01, 0.872, 0.936, 'latchPost', 0.030);

    // ---- pillar trims: one moulding from the sill up under the headliner, edges rolled over to the seals, flaring where it meets the rail
    const mould = (xa, xb, name, flare) => {                       // xa(y), xb(y): rear and front edge
      const ys = [floorY + 0.004, 0.86, 0.95, 1.05, 1.15, 1.25, 1.34, 1.39, 1.42, 1.4315, 1.4325, 1.4345, 1.4355, 1.46, 1.52, 1.60, 1.70, 1.80, 1.86, 1.89, 1.915, 1.935, 1.950, 1.962, 1.975];
      put(webOut(ys.map((y) => { const t = Math.max(0, (y - 1.875) / 0.100), k = 0.065 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, t) ** 2))), a = xa(y) - flare[0] * k, b = xb(y) + flare[1] * k, z = trimZ(y) + (y > 1.4320 && y < 1.4350 ? 0.0022 : 0), w = b - a, u = [[0, 0.036], [0.0005, 0.012], [0.004, 0.0045], [0.012, 0.0008], [0.026, -0.0012]], q = [0.30, 0.5, 0.70].map((f) => [w * f, -0.0020]); return [...u.map(([d, n]) => [a + d, y, z + n]), ...q.map(([d, n]) => [a + d, y, z + n]), ...u.slice().reverse().map(([d, n]) => [b - d, y, z + n])]; }), [0, 0, -1]), trim, name);
    };
    mould(() => BP - 0.130, () => BP + 0.070, 'bPillarTrim', [1, 1]); mould((y) => Math.min(1.545, 1.462 + 0.142 * Math.max(0, y - 1.465)), () => CX + 0.008, 'cPillarTrim', [0, 1]);

    // ---- the rubber seal: a round bulb in one closed loop round each opening, with a flat lip on the pillars that reaches back to the paint
    const loop = (side1, top, side2, r) => { const P = [...side1, ...top, ...side2]; put(bead(P.map(([x, y, z]) => [x, y, -z]), r, { seg: 8, per: 1, closed: true, tension: 0.5 }), rubber, 'openingSeal'); };
    const up = (x, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(a, b, i / n); return [x, y, trimZ(y) + 0.0165]; }), arc = (cx, cy, r, a0, a1, zf, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n), y = cy + r * Math.sin(a); return [cx + r * Math.cos(a), y, zf(i / n, y)]; }), H = Math.PI / 2, [ys, zs] = SILL;
    const run = S.filter((q) => q.cx > 2.735).map((q) => { const z = skinY(q.y) - (q.d - 0.004) * Math.cos(D.tumble); return [q.x, q.y - (q.d - 0.004) * Math.sin(D.tumble) * 0, z]; }).filter((p) => p[1] > 1.26), xB = BP + 0.0795, zt = (y) => trimZ(y) + 0.0165, z1 = run[run.length - 1];   // from the hinge side up and back to the B-pillar
    loop([...arc(xB + 0.05, ys + 0.05, 0.05, Math.PI * 1.5, Math.PI, (t) => lerp(zs, zt(0.87), t)), ...up(xB, 0.92, 1.86, 12)],
      [...arc(xB + 0.062, z1[1] - 0.062, 0.062, Math.PI, H, (t, y) => lerp(zt(y), z1[2], t)).slice(1), ...run.slice().reverse().filter((_, i) => i % 3 === 0)],
      [[HX, 1.20, 0.8205], [HX, 1.10, 0.8205], [HX, 1.00, 0.8205], ...arc(HX - 0.105, ys + 0.105, 0.105, 0, -H, (t) => lerp(0.8205, zs, t)), [3.40, ys, zs], [3.10, ys, zs], [2.85, ys, zs]], 0.0088);
    const rc = offPath(GHO.rear.cut.filter((p) => p[0] < 2.36), 1).map((q, i) => { const c = GHO.rear.cut.filter((p) => p[0] < 2.36)[i]; return [c[0] + (q[0] - c[0]) * 0.016, c[1] + (q[1] - c[1]) * 0.016]; }).filter((p) => p[1] > 1.50), xR = BP - 0.1395, y9 = rc[0][1], zr = (y) => skinY(y) - 0.043 * Math.cos(D.tumble), xC = rc[rc.length - 1][0];
    loop([...arc(xR - 0.05, ys + 0.05, 0.05, -H, 0, (t) => lerp(zs, zt(0.87), t)), ...up(xR, 0.92, 1.86, 12)], [...arc(xR - 0.062, y9 - 0.062, 0.062, 0, H, (t, y) => lerp(zt(y), zr(y9), t)).slice(1), ...rc.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, lerp(zt(y), zr(y), ss(1.60, 1.90, y))])],
      [...up(xC, 1.44, 0.92, 7), ...arc(xC + 0.05, ys + 0.05, 0.05, Math.PI, Math.PI * 1.5, (t) => lerp(zt(0.87), zs, t)), [1.90, ys, zs], [2.20, ys, zs]], 0.0088);
    for (const [x, d] of [[xB - 0.003, -1], [xR + 0.003, 1], [CX + 0.012, -1]]) put(webOut([0.80, 0.95, 1.10, 1.25, 1.35, 1.43, 1.46, 1.60, 1.75, 1.90, 1.955].map((y) => { const z = zt(y), b = Math.max(z + 0.012, lean(0.900, y)); return [[x, y, z - 0.006], [x + d * 0.004, y, z + 0.006], [x + d * 0.030, y, lerp(z + 0.008, b, 0.5)], [x + d * 0.062, y, b]]; }), [0, 0, 1]), rubber, 'sealLip');

    // black return between the dash end's tan piece and the seal, down to the kick panel (5490, 7874)
    const xt = (y) => lerp(3.613, 3.526, (y - 1.041) / 0.468); put(webOut([1.030, 1.06, 1.12, 1.20, 1.28, 1.36, 1.44, 1.50, 1.545].map((y) => { const h = lerp(0, 0.010, ss(1.44, 1.545, y)); return [[HX - 0.004, y, 0.8240 - h], [HX - 0.009, y, 0.8150 - h], [HX - 0.017, y, 0.8110 - h], [lerp(HX, xt(y), 0.6), y, 0.8120 - h], [xt(y) - 0.002, y, 0.8160 - h], [xt(y) - 0.003, y, 0.8200 - h]]; }), [-0.2, 0, -1]), trim, 'hingeTrim');

    if (s < 0) {                                                  // hood release: a pull in a pocket of the driver's kick panel (5490, 5491)
      const h = new THREE.Group(); h.name = 'hoodRelease'; h.position.set(3.590, 0.950, 0.8095); h.rotation.set(0, Math.PI + 0.040, 0.22); g.add(h);
      const pk = slab(roundedRectShape(0.054, 0.086, 0.008), 0.004, 0.0010, rubber, 1); pk.position.z = 0.0012; pk.name = 'hoodReleasePocket'; h.add(pk);
      const lv = slab(roundedRectShape(0.042, 0.072, 0.007), 0.014, 0.0035, PM.lever(), 3); lv.position.set(0.003, -0.003, 0.0085); lv.rotation.x = -0.10; lv.name = 'hoodReleaseLever'; h.add(lv); out.hoodRelease = h;
    }
  }
  return out;
}
/** grid of points as a skin facing roughly along `dir` */
function webOut(rows, dir) { const m = web(rows, null, '', () => dir); return m.geometry; }
