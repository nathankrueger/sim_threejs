// Hood: crowned middle, one soft slope down to a shelf beside it (7 cm over 7 cm amidships, 4 cm at the nose), long stamped grooves, upright nose with SUPER DUTY letters and a
// folded chin that drops between the lamps to the grille's top bar (9575, 2772). Its rear edge bows forward round the cowl panel; hinged near the rear corners; lined underside.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { D, HOOD, NOSE, bowX, grooveZ, hoodRear, hoodSkin, noseX, shutZ } from './dims.js';
import { TM } from './mats.js';
import { patch } from './loft.js';
import { subdivide } from './sculpt.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const GAP = 0.0045;                                        // shut line
/** Lower edge of the nose: level with the lamps' tops all the way across; between the lamps the gloss black strip follows below it (front-face.js; 9575). */
export const noseEdge = () => NOSE.lampTop;
export const EDGE_R = 0.0045;                                    // both sheets round over into the shut line with this radius: the gap lies in a soft dark band, not in a line thinner than a pixel that breaks up into dashes

/** Grid of points rows[i][j] → indexed geometry facing (row direction × column direction), or the other way with flip. */
export function sheet(rows, flip = false) {
  const R = rows.length, C = rows[0].length, pos = new Float32Array(R * C * 3), uv = new Float32Array(R * C * 2), idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => { pos.set(p, (i * C + j) * 3); uv.set([p[0], p[2]], (i * C + j) * 2); }));
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j, b = a + C; if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); gridNormals(g, R, C); return g;
}
/** Normals of a grid of R × C points from second-order differences along both directions: uneven spacing leaves no trace in the reflections. */
export function gridNormals(g, R, C) {
  const p = g.attributes.position.array, n = new Float32Array(p.length), I = g.index.array, none = new Uint8Array(R * C);
  const diff = (a, b, c) => { const o = [0, 0, 0]; let h1 = 0, h2 = 0; for (let k = 0; k < 3; k++) { h1 += (p[b + k] - p[a + k]) ** 2; h2 += (p[c + k] - p[b + k]) ** 2; } h1 = Math.sqrt(h1); h2 = Math.sqrt(h2); for (let k = 0; k < 3; k++) { const u = h1 > 1e-7 ? (p[b + k] - p[a + k]) / h1 : 0, v = h2 > 1e-7 ? (p[c + k] - p[b + k]) / h2 : 0; o[k] = h1 < 1e-7 ? v : h2 < 1e-7 ? u : (u * h2 + v * h1) / (h1 + h2); } return o; };
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const q = 3 * (i * C + j), a = diff(i ? q - 3 * C : q, q, i < R - 1 ? q + 3 * C : q), b = diff(j ? q - 3 : q, q, j < C - 1 ? q + 3 : q);
    const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z); if (l < 1e-9) { none[i * C + j] = 1; continue; } n[q] = x / l; n[q + 1] = y / l; n[q + 2] = z / l;
  }
  // where several points of a row lie on one spot, they take the normal of the next one along the row
  const take = (a, b) => { if (none[a] && !none[b]) { for (let k = 0; k < 3; k++) n[a * 3 + k] = n[b * 3 + k]; none[a] = 0; } };
  for (let i = 0; i < R; i++) { const o = i * C; for (let j = 1; j < C; j++) take(o + j, o + j - 1); for (let j = C - 2; j >= 0; j--) take(o + j, o + j + 1); }
  // agree with the winding
  let s = 0; for (let t = 0; t < I.length; t += 3) { const [A, B, D] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((k) => p[B + k] - p[A + k]), v = [0, 1, 2].map((k) => p[D + k] - p[A + k]); s += (u[1] * v[2] - u[2] * v[1]) * n[A] + (u[2] * v[0] - u[0] * v[2]) * n[A + 1] + (u[0] * v[1] - u[1] * v[0]) * n[A + 2]; }
  if (s < 0) for (let i = 0; i < n.length; i++) n[i] = -n[i];
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}

export function buildHood(root, out, paint) {
  const X0 = D.hoodRearX, Y0 = D.hoodRearY, pivot = new THREE.Group(); pivot.position.set(X0, Y0, 0); pivot.name = 'hoodPivot'; root.add(pivot);
  const at = (X, y, z) => [bowX(X, z) - X0, y - Y0, z];             // unbowed truck coordinates → pivot frame
  const add = (g, m, n) => { const o = new THREE.Mesh(g, m); o.name = n; o.receiveShadow = true; pivot.add(o); return o; };

  // -------------------------------------------------------------- outer skin
  // columns follow the character lines, so every edge runs along one row of points
  const seg = (a, b, n, k = 0) => Array.from({ length: n }, (_, i) => { const t = i / n; return [a, b, t - k * Math.sin(2 * Math.PI * t) / (2 * Math.PI)]; });
  const COL = [...seg(0, 1, 18), ...seg(1, 2, 14, 0.4), ...seg(2, 3, 14, 0.5), ...seg(3, 4, 12), ...seg(4, 5, 18), ...seg(5, 6, 12), ...seg(6, 7, 10), ...seg(7, 8, 8), [8, 8, 0]];
  const less = (a, b) => 0.5 * (a + b - Math.sqrt((a - b) ** 2 + 0.0004));         // toward the cowl the shut line cuts across the slope: the columns close up ahead of it
  const knots = (X) => { const e = HOOD.dome.zu(X), f = HOOD.foot.zu(X), s = HOOD.shut.zu(X) - GAP / 2, [i, o] = grooveZ(X), w = 0.022; return [0, i, o - 0.030, o + 0.004, less(e - w, s - 0.085), less(e + w, s - 0.050), less(f, s - 0.022), s - EDGE_R, s]; };
  const zCol = (c, X) => { const K = knots(X), [a, b, t] = COL[c]; return K[a] + (K[b] - K[a]) * (a === 7 ? Math.sin(t * Math.PI / 2) : t); };
  // front lip: the crowned middle rolls over in a clear crest 8 cm deep, the shelf beside it over a tighter edge (9575, 1957, 9458)
  const lip = (z, zAt) => {
    let X = 5.26; for (let k = 0; k < 40; k++) X = noseX(hoodSkin(X, zAt(X)));             // where the top would meet the nose
    const w = ss(0.71, 0.50, Math.abs(z)), rx = 0.022 + 0.058 * w, ry = 0.020 + 0.028 * w, yc = hoodSkin(X, zAt(X)), za = zAt(X - rx), a = [X - rx, hoodSkin(X - rx, za)], yb = yc - ry, b = [noseX(yb), yb], e = 1e-3, m = (hoodSkin(X - rx, za) - hoodSkin(X - rx - e, zAt(X - rx - e))) / e, q = [a[0] + rx * 0.5, a[1] + m * rx * 0.5], r = [noseX(yb + ry * 0.5), yb + ry * 0.5];
    const at = (t) => { const u = 1 - t, A = u ** 4, B = 4 * u ** 3 * t, C = 6 * u * u * t * t, D = 4 * u * t ** 3, E = t ** 4; return [A * a[0] + B * q[0] + C * X + D * r[0] + E * b[0], A * a[1] + B * q[1] + C * yc + D * r[1] + E * b[1]]; };      // no curvature at either end
    return { X, yc, rx, za, yb, at };
  };
  // rear edge: every column starts on the bowed line in front of the cowl panel, rolled over and turned under to the inner panel
  const NP = 4, REAR = [[0.0260, -0.0300], [0, -0.0160], [0, -0.0035], [0.0011, -0.0010]], EDGE = 0.0036, start = (c) => { let X = 4.1; for (let k = 0; k < 60; k++) X = 0.5 * X + 0.5 * hoodRear(zCol(c, X)); const z = zCol(c, X); return [X, z, Math.hypot(1, (hoodRear(z + 1e-3) - hoodRear(z - 1e-3)) / 2e-3)]; };
  const NC = COL.length, NT = 130, NL = 18, column = (c) => {
    let X = 5.26; for (let k = 0; k < 40; k++) X = noseX(hoodSkin(X, zCol(c, X)));
    const z = zCol(c, X), P = [], { rx: r, za, yb, at: L } = lip(z, (x) => zCol(c, x)), [XR, zR, kR] = start(c), X1 = XR + EDGE * kR, y1st = hoodSkin(X1, zCol(c, X1)); for (const [d, dy] of REAR) P.push([XR + d * kR, (d > 0.01 ? hoodSkin(XR + d * kR, zR) : y1st) + dy, zR]);
    for (let i = 0; i <= NT; i++) { const q = i / NT, x = X1 + (X - r - X1) * (0.45 * q + 0.55 * q * q), zz = zCol(c, x); P.push([x, hoodSkin(x, zz), zz]); }
    const lean = (y) => z - ss(0.72, 0.848, z) * (HOOD.shut.z(5.10) - shutZ(y));
    for (let i = 1; i <= NL; i++) { const t = i / NL, [x, y] = L(t); P.push([x, y, lean(y) + (za - z) * (1 - t) ** 2]); }
    const e = noseEdge(z), chin = Math.max(NOSE.crease, e + 0.0068), y1 = chin + 0.0045, y2 = chin - 0.0035 * Math.min(1, (chin - e) / 0.02), y3 = e + 0.0026;
    for (let i = 1; i <= 11; i++) { const y = yb + (y1 - yb) * (i / 11); P.push([noseX(y), y, lean(y)]); }
    for (let i = 1; i <= 5; i++) { const y = y1 + (y2 - y1) * (i / 5); P.push([noseX(y), y, lean(y)]); }
    for (let i = 1; i <= 5; i++) { const y = y2 + (y3 - y2) * (i / 5); P.push([noseX(y), y, lean(y)]); }
    const xe = noseX(y3), ze = lean(y3); for (const [dx, dy] of [[-0.0008, -0.0015], [-0.0026, -0.0026], [-0.010, -0.0024], [-0.024, -0.0020]]) P.push([xe + dx, y3 + dy, ze]);   // rolled edge and flange
    return P;
  };
  const half = Array.from({ length: NC }, (_, c) => column(c)), NR = half[0].length;
  // side edge: the last columns round over into the shut line, square to the sheet's own profile
  const sunk = (P, d, dz = 0) => P.map((p, i) => { const q = P[Math.max(0, i - 1)], r = P[Math.min(NR - 1, i + 1)], tx = r[0] - q[0], ty = r[1] - q[1], l = Math.hypot(tx, ty) || 1, k = i > NR - 6 || i < NP - 1 ? 0 : 1; return [p[0] + (ty / l) * d * k, p[1] - (tx / l) * d * k, p[2] + dz]; });
  const last = half[NC - 1]; for (let c = 0; c < NC; c++) { const [k, , t] = COL[c]; if (k >= 7) half[c] = sunk(half[c], EDGE_R * (1 - Math.cos((k === 8 ? 1 : t) * Math.PI / 2))); }
  half.push(sunk(last, EDGE_R + 0.0030), sunk(last, 0.016));
  const all = [...half.slice(1).reverse().map((P) => P.map((p) => [p[0], p[1], -p[2]])), ...half];
  const skin = add(sheet(Array.from({ length: NR }, (_, i) => all.map((P) => at(...P[i]))), true), paint, 'hood'); skin.castShadow = true;
  { // normals of the top from the surface itself, not from the grid
    const N = skin.geometry.attributes.normal, e = 5e-4, C = all.length, P = (X, z) => [bowX(X, z), hoodSkin(X, z), z];
    const R0 = COL.length - COL.findIndex(([k]) => k === 7) + 2; for (let i = 0; i < NT; i++) for (let j = R0; j < C - R0; j++) { const [X, , z] = all[j][i + NP], a = P(X + e, z), b = P(X - e, z), c = P(X, z + e), d = P(X, z - e), u = a.map((v, k) => v - b[k]), v = c.map((q, k) => q - d[k]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n); N.setXYZ((i + NP) * C + j, n[0] / l, n[1] / l, n[2] / l); }
  }

  // ------------------------------------------------------------- underside
  // inner panel in body colour, a flat rim with a stamped pan and ribs, closed down behind the nose; black insulation blanket clipped into its middle
  const XE = 4.030, XU = (u, z) => { const a = hoodRear(z) + 0.024; return a + (5.215 - a) * u; }, zU = (u) => HOOD.shut.zu(XE + (5.215 - XE) * u) - 0.036;
  const pan = (u, z) => { const e = Math.min(u, 0.985 - u) * 1.25, f = Math.min(e, zU(u) - Math.abs(z)), inR = ss(0.075, 0.105, f), rib = Math.max(ss(0.030, 0.012, Math.abs(Math.abs(z) - 0.50)), ss(0.030, 0.012, Math.abs(Math.abs(z) - 0.16 - (u - 0.1) * 0.10))); return 0.030 - 0.013 * inR * (1 - 0.85 * rib); };
  const flat = (X, z) => { let m = 1e9; for (const d of [-0.05, -0.025, 0, 0.025, 0.05]) m = Math.min(m, hoodSkin(X, Math.abs(z) + d < 0 ? 0 : Math.abs(z) + d)); return m; };   // spans the grooves
  add(patch((u, v) => { const z = (v - 0.5) * 2 * zU(u), X = XU(u, z); return at(X, flat(X, z) - pan(u, z), z); }, 90, 130), TM.paintUnder(), 'hoodUnderside');
  add(patch((u, v) => { const z = (v - 0.5) * 2 * zU(1), a = [XU(1, z), flat(XU(1, z), z) - 0.030], b = [noseX(1.262) - 0.030, Math.max(1.268, noseEdge(z) + 0.016)], c = [noseX(NOSE.lip) - 0.022, noseEdge(z) + 0.003], p = u < 0.5 ? a.map((q, k) => q + (b[k] - q) * u * 2) : b.map((q, k) => q + (c[k] - q) * (u * 2 - 1)); return at(p[0], p[1], z); }, 12, 110), TM.paintUnder(), 'hoodNoseInner');
  add(patch((u, v) => { const w = 0.56 - 0.10 * u, z = (v - 0.5) * 2 * w, X = XU(0.11 + 0.70 * u, z), r = Math.min(Math.min(u, 1 - u) * 0.95, (0.5 - Math.abs(v - 0.5)) * 2 * w), puff = 0.007 * ss(0, 0.035, r) - 0.004 * Math.max(ss(0.012, 0, Math.abs(Math.abs(z) - 0.22)), ss(0.016, 0, Math.abs(u - 0.5))); return at(X, flat(X, z) - 0.0335 + 0.0030 * ss(0.008, 0, r) - puff, z); }, 60, 70), TM.hoodBlanket(), 'hoodBlanket');
  for (const [u, z] of [[0.21, 0.44], [0.21, -0.44], [0.21, 0], [0.47, 0.42], [0.47, -0.42], [0.73, 0.36], [0.73, -0.36], [0.73, 0], [0.47, 0]]) { const X = XU(u, z), c = add(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 22), TM.satinBlack(), 'hoodClip'); c.position.set(...at(X, flat(X, z) - 0.0425, z)); }

  // --------------------------------------------- SUPER DUTY, pressed out of the nose in body colour (9575)
  {
    const H = 0.0385, LW = 0.083, ADV = 0.0985, SP = 0.056, yMid = 1.2875, letters = superDutyShapes(), geos = []; let pen = 0;
    const W = [...'SUPER DUTY'].reduce((w, ch) => w + (ch === ' ' ? SP : ADV), 0) - (ADV - LW), slant = (P) => P.map((q) => new THREE.Vector2(pen + q.x * LW - W / 2 + 0.32 * (q.y - 0.5) * H, (q.y - 0.5) * H * 0.91));
    for (const ch of 'SUPER DUTY') {                               // 3 mm of wall and a 2 mm bevel, as wide on every edge
      if (ch === ' ') { pen += SP; continue; }
      const L = letters[ch], sh = new THREE.Shape(slant(L.getPoints(2))); sh.holes = L.holes.map((h) => new THREE.Path(slant(h.getPoints(2))));
      const q = new THREE.ExtrudeGeometry(sh, { depth: 0.0030, bevelEnabled: true, bevelThickness: 0.0020, bevelSize: 0.0022, bevelOffset: -0.0022, bevelSegments: 1, curveSegments: 2 }); q.deleteAttribute('uv'); geos.push(q); pen += ADV;
    }
    const g = subdivide(mergeGeometries(geos), 0.011);           // short edges: strokes follow the curved nose
    const roll = new Map(), faceX = (z, y) => { const k = Math.round(Math.abs(z) * 500); if (!roll.has(k)) roll.set(k, lip(k / 500, () => k / 500)); const L = roll.get(k); if (y <= L.yb) return noseX(y); let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const t = (lo + hi) / 2; if (L.at(t)[1] > y) lo = t; else hi = t; } return L.at(lo)[0]; };
    const face = (z, y) => new THREE.Vector3(...at(faceX(z, y), y, z)), pos = g.attributes.position, nor = g.attributes.normal, e = 1e-3, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {                          // set on the nose with its own frame, so faces and bevels take the nose's curve into their reflections
      const y = yMid + pos.getY(i), z = -pos.getX(i), h = pos.getZ(i) - 0.0024, P = face(z, y); a.subVectors(face(z, y + e), P).normalize(); b.subVectors(P, face(z + e, y)).normalize(); const N = b.clone().cross(a).normalize();
      pos.setXYZ(i, P.x + N.x * h, P.y + N.y * h, P.z + N.z * h); const n = b.multiplyScalar(nor.getX(i)).addScaledVector(a, nor.getY(i)).addScaledVector(N, nor.getZ(i)).normalize(); nor.setXYZ(i, n.x, n.y, n.z);
    }
    add(g, paint, 'hoodSuperDutyLetters');
  }
  out.hoodPivot = pivot; out.hood = skin; out.hoodRestY = Y0;
}

/** Blocky, chamfered Super Duty letterforms in a unit box (x 0..1, y 0..1). */
function superDutyShapes() {
  const tx = 0.15, ty = 0.2, c = 0.11, m = 0.5;
  const sh = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
  const bowlHole = [[tx, 0.6], [1 - tx, 0.6], [1 - tx, 1 - ty], [tx, 1 - ty]];
  return {
    S: sh([[c, 1], [1, 1], [1, 1 - ty], [tx, 1 - ty], [tx, 0.6], [1 - c, 0.6], [1, 0.5], [1, c], [1 - c, 0], [0, 0], [0, ty], [1 - tx, ty], [1 - tx, 0.4], [c, 0.4], [0, 0.5], [0, 1 - c]]),
    U: sh([[0, 1], [0, c], [c, 0], [1 - c, 0], [1, c], [1, 1], [1 - tx, 1], [1 - tx, ty], [tx, ty], [tx, 1]]),
    P: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, 0.5], [1 - c, 0.4], [tx, 0.4], [tx, 0]], [bowlHole]),
    E: sh([[0, 0], [1, 0], [1, ty], [tx, ty], [tx, 0.4], [0.82, 0.4], [0.82, 0.6], [tx, 0.6], [tx, 1 - ty], [1, 1 - ty], [1, 1], [0, 1]]),
    R: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, 0.52], [0.93, 0.45], [1, 0.38], [1, 0], [1 - tx, 0], [1 - tx, 0.32], [1 - tx - 0.08, 0.4], [tx, 0.4], [tx, 0]], [bowlHole]),
    D: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, c], [1 - c, 0]], [[[tx, ty], [1 - tx, ty], [1 - tx, 1 - ty], [tx, 1 - ty]]]),
    T: sh([[0, 1], [1, 1], [1, 1 - ty], [m + tx / 2, 1 - ty], [m + tx / 2, 0], [m - tx / 2, 0], [m - tx / 2, 1 - ty], [0, 1 - ty]]),
    Y: sh([[0, 1], [0.21, 1], [m, 0.66], [0.79, 1], [1, 1], [m + tx * 0.58, 0.46], [m + tx * 0.58, 0], [m - tx * 0.58, 0], [m - tx * 0.58, 0.46]]),     // slanted arms meeting over the stem (9575)
  };
}
