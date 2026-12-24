// Door openings: what you see of the body with a door open (photos 5491, 7874): painted rocker rising
// to a black scuff plate at floor height, painted posts ahead of, between and behind the doors, black
// lower trims inside them, and the rubber seal running round each opening. Above the belt: the padded A-pillar
// trims with grab handle and tweeter (5488, 5490, 7874, 1527) and the soft rails over the doors. Built right-hand
// side, mirrored for the left.
import * as THREE from 'three';
import { D, beltAt, GHO, offPath, skinY } from './dims.js';
import { TM } from './mats.js';
import { rbox } from '../core/geom.js';
import { PM } from './doorpanel.js';
import { bead, dense, fillet, lerp, ss } from './sculpt.js';
import { roofY } from './body-cab.js';
import { label, labelMesh } from './dash-kit.js';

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

/**
 * One padded trim from the dash end up the A-pillar and back over both doors. It starts at the opening's rubber seal, rounds
 * over into the cabin and ends behind the windshield's black border (pillar) or under the headliner (rail).
 */
function pillarTrims(root, cab, { pillarTrim, headliner }) {
  const SN = Math.sin(Math.atan(Math.tan(D.tumble))), CS = Math.cos(D.tumble), at = (x, y, d) => [x, y - d * SN, skinY(y) - d * CS];   // d behind the painted skin
  const FX = D.frontDoor[1], line = dense([[FX, 1.24], ...GHO.front.cut.slice().reverse(), ...GHO.rear.cut.filter((p) => p[0] > 1.74), [1.545, 1.967]], 0.014), inw = offPath(line, 1);
  // ahead of the front door the seal draws back 10 cm to the hinge post and sits deeper (5491)
  const S = line.map(([x, y], i) => { const h = x > 3.4 ? ss(1.64, 1.45, y) : 0, e = lerp(0.004, 0.098, h), ux = inw[i][0] - x, uy = inw[i][1] - y; return { x: x + ux * e, y: y + uy * e, d: lerp(0.047, (skinY(y) - 0.8200) / CS, h), h, cx: x, cy: y, ux, uy }; });
  const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const i0 = line.findIndex((p) => p[1] > 1.45), TX = D.windshield.tx, i1 = line.findIndex((p) => p[0] < TX - 0.001), mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
  const glass = (v) => { const p = cab.wsPoint(1, v, 0.007); return [p[0], p[1] - 0.003, p[2] - 0.022]; }, W0 = glass(0.02);
  const inner = (i) => {                                         // where the trim ends: along the glass, then along the headliner
    const x = line[i][0]; if (i < i0) return [W0[0], W0[1] - (1.45 - line[i][1]), W0[2]];
    const g = glass(lerp(0.02, 0.985, Math.min(1, (len[i] - len[i0]) / (len[i1] - len[i0])))); if (i <= i1) return g;
    const X = Math.max(1.53, x), hl = [X, roofY(X, 0.570) - 0.0315, 0.570]; return mix3([x, g[1] - 0.012, g[2]], hl, ss(TX - 0.001, TX - 0.171, x));
  };
  const rows = S.map((q, i) => {
    const w = inner(i), r = ss(TX + 0.039, TX - 0.141, line[i][0]), a0 = at(q.x, q.y, q.d), a1 = at(q.x + q.ux * lerp(0.001, 0.010, r), q.y + q.uy * lerp(0.001, 0.010, r), q.d + 0.036), a2 = mix3([w[0] - 0.034, w[1] - 0.026, w[2] - 0.006], [w[0], w[1] - 0.012, w[2] + 0.030], r);
    const pts = Array.from({ length: 19 }, (_, j) => { const t = j / 18, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((k) => c[0] * a0[k] + c[1] * a1[k] + c[2] * a2[k] + c[3] * w[k]); });
    const q2 = ss(TX - 0.021, TX - 0.161, line[i][0]), tail = (a, b) => w.map((v, k) => v + lerp(a[k], b[k], q2));   // the last two: closing up to 1 mm short of the glass, or up behind the headliner
    return [...pts, tail([0.0014, 0.0025, 0], [0.004, 0.012, -0.002]), tail([0.0025, 0.0044, 0], [0.008, 0.024, -0.003])];
  });
  const seam = line.findIndex((p) => p[0] < TX + 0.079), inside = () => [-0.6, -0.2, -0.7];
  root.add(web(rows.slice(0, seam + 1), pillarTrim, 'aPillarTrim', inside));
  root.add(web(rows.slice(seam).map((r) => r.map(([x, y, z], j) => { const k = Math.min(1, j / 3) * 0.0015; return [x, y - k * 0.5, z - k * 0.8]; })), headliner, 'roofRailTrim', inside));   // the headliner laps over the pillar trim
  root.add(web([seam, seam + 1].map((i) => rows[i].map(([x, y, z]) => [x + (i === seam ? 0.0004 : 0), y - 0.0002, z - 0.0002])), PM.pocket(), 'aPillarTrimSeam', inside));
  // painted hinge face between the shut line and the seal, ahead of the front door
  const hf = S.filter((q) => q.h > 0); root.add(web(hf.map((q) => [at(q.cx - q.ux * 0.002, q.cy - q.uy * 0.002, 0.028), at(q.cx - q.ux * 0.0015, q.cy - q.uy * 0.0015, 0.060), at(q.cx + q.ux * 0.001, q.cy + q.uy * 0.001, Math.min(q.d, 0.084)), at(lerp(q.cx, q.x, 0.55), lerp(q.cy, q.y, 0.55), lerp(0.047, 0.092, q.h)), at(q.x, q.y, q.d)]), TM.paint(), 'hingeFace', () => [0, 0, 1]));
  root.add(Object.assign(new THREE.Mesh(bead(hf.map((q) => { const p = at(q.x, q.y, q.d - 0.004); return [p[0], p[1], -p[2]]; }), 0.0095, { seg: 8, per: 1 }), PM.pocket()), { name: 'openingSeal' }));

  // ---- a frame on the trim: point, along the pillar (up), out into the cabin, across
  const V = (p) => new THREE.Vector3(...p), spot = (f, w) => {
    const L = len[i0] + (len[i1] - len[i0]) * f; let i = i0; while (len[i + 1] < L) i++; const k = (L - len[i]) / (len[i + 1] - len[i]), P = (o, u) => { const a = rows[i + o], t = u * 18, j = Math.min(17, Math.floor(t)); return V(mix3(mix3(a[j], a[j + 1], t - j), mix3(rows[i + o + 1][j], rows[i + o + 1][j + 1], t - j), k)); };
    const p = P(0, w), A = P(4, w).sub(P(-4, w)).normalize(), c = P(0, Math.min(1, w + 0.08)).sub(P(0, Math.max(0, w - 0.08))), O = c.cross(A).normalize(); if (O.x > 0) O.negate(); return { p, A, O, B: A.clone().cross(O).normalize() };
  };
  // grab handle: a flat-sided moulded loop growing out of the trim, longer foot at the top, inlaid ring round the opening
  {
    const { p, A, O, B } = spot(0.47, 0.42), PT = dense(fillet([[-0.094, -0.004], [0.094, -0.004], [0.076, 0.062], [-0.078, 0.062]], [0.012, 0.012, 0.024, 0.024], 9), 0.006, true), n = PT.length, SEG = 28, ring = [], lines = [[], []];
    for (let i = 0; i <= n; i++) {
      const c = PT[i % n], a = PT[(i - 1 + n) % n], b = PT[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;   // away from the opening
      const low = ss(0.050, 0.0, c[1]), up = c[0] > 0 ? 1 : 0.35, ho = 0.0145 + 0.020 * low * up, hi = 0.0135, th = 0.0185 + 0.007 * low, r = [], e = 2 / 3.4, P = (d, t) => p.clone().addScaledVector(A, c[0] + nx * d).addScaledVector(O, c[1] + ny * d).addScaledVector(B, t);
      for (let k = 0; k <= SEG; k++) { const q = (k / SEG) * Math.PI * 2, C = Math.cos(q), Z = Math.sin(q); r.push(P(Math.sign(C) * Math.abs(C) ** e * (C > 0 ? ho : hi), Math.sign(Z) * Math.abs(Z) ** e * th).toArray()); }
      ring.push(r); [1, -1].forEach((g, m) => { const q = P(-hi * 0.38, g * (th * 0.985)); lines[m].push([q.x, q.y, -q.z]); });
    }
    const w = web(ring, pillarTrim, 'grabHandle', () => { const c = PT[n >> 1], k = SEG >> 1, q = V(ring[n >> 1][k]), o = p.clone().addScaledVector(A, c[0]).addScaledVector(O, c[1]); return q.sub(o).toArray(); });
    { const N = w.geometry.attributes.normal, M = SEG + 1; for (let i = 0; i <= n; i++) { const a = i * M, b = a + SEG, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } for (let k = 0; k < M; k++) N.setXYZ(n * M + k, N.getX(k), N.getY(k), N.getZ(k)); }
    root.add(w); for (const L of lines) root.add(Object.assign(new THREE.Mesh(bead(L.filter((_, i) => i % 2 === 0), 0.0008, { seg: 5, per: 1.5 }), PM.pocket()), { name: 'grabHandleInlay' }));
  }
  // tweeter in a round boss low on the trim (1527, 0111)
  {
    const { p, O } = spot(0.125, 0.52), tw = new THREE.Group(); tw.name = 'tweeter'; tw.position.copy(p).addScaledVector(O, 0.013); tw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), O.clone().add(new THREE.Vector3(-0.25, 0.05, -0.25)).normalize()); root.add(tw);
    const lathe = (P, m, name) => { const o = new THREE.Mesh(new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), 40), m); o.geometry.rotateX(Math.PI / 2); o.name = name; o.castShadow = o.receiveShadow = true; tw.add(o); };
    lathe([[0.0500, -0.050], [0.0430, -0.018], [0.0392, 0.001], [0.0372, 0.0045], [0.0345, 0.0050], [0.0335, 0.0034], [0.0333, 0.0010]], pillarTrim, 'tweeterBoss');
    const gr = labelMesh(label('tweeterR', 220, 220, (k, W, H) => { k.beginPath(); k.arc(W / 2, H / 2, W / 2 - 2, 0, 7); k.clip(); k.fillStyle = '#0a0a0b'; k.fillRect(0, 0, W, H); k.fillStyle = '#3a3b3e'; for (let y = 2; y < H; y += 9) for (let x = (y % 18) / 2; x < W; x += 9) k.fillRect(x, y, 4.5, 4.5); }), 0.0672, 0.0672); gr.position.z = 0.0028; gr.name = 'tweeterGrille'; tw.add(gr);
  }
}

export function buildApertures(root, cab, mats) {
  const paint = TM.paint(), black = PM.upper(), paintDS = paint, blackDS = Object.assign(PM.upper().clone(), { side: THREE.DoubleSide, name: 'postTrim' }), floorY = D.rideHeight.cabFloor, y0 = D.doorBotY;
  const X0 = D.cabBackX + 0.045, X1 = D.fenderRearX + 0.02;
  const FX = D.frontDoor[1], BP = D.bPillarX, CX = D.rearDoor[0];
  for (const s of [1, -1]) {
    const g = new THREE.Group(); g.name = 'doorOpening_' + (s > 0 ? 'R' : 'L'); if (s < 0) g.scale.z = -1; root.add(g);
    const box = (xa, xb, ya, yb, za, zb, m, name, r = 0.01) => { const b = rbox(xb - xa, yb - ya, zb - za, m, { r }); b.position.set((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2); b.name = name; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    // sill: black scuff plate at floor height, painted step down to the rocker
    const K = D.cabHalfW - 1.0, zK = (L) => L.map(([z, y]) => [z + K, y]);
    g.add(runX(zK([[0.770, floorY + 0.0105], [0.790, floorY + 0.0165], [0.826, floorY + 0.0165], [0.836, floorY + 0.011], [0.8385, floorY - 0.004]]), X0, X1, black, 'scuffPlate'));
    for (let i = 0; i < 4; i++) for (const [a, b] of [[CX + 0.09, BP - 0.12], [BP + 0.12, FX - 0.14]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.0050, 0.0032), PM.satin()); r.name = 'scuffRib'; r.position.set((a + b) / 2, floorY + 0.0152, 0.7955 + K + i * 0.0085); g.add(r); }
    g.add(runX(zK([[0.8375, floorY], [0.8375, 0.700], [0.8400, 0.672], [0.8520, 0.652], [0.8820, 0.636], [0.9250, 0.618], [0.9360, 0.606], [0.9365, 0.575]]), X0, X1, paint, 'sillPainted'));
    // posts: hinge post ahead of the front door, B-post between the doors, latch post behind the rear door; all lean in with the body
    const lean = (z, y) => Math.min(z + K, skinY(y) - (1 - z)), post = (xa, xb, ya, yb, zi, zo, m, name) => {
      const n = 12, r = 0.010, rows = Array.from({ length: n + 1 }, (_, i) => { const y = lerp(ya, yb, i / n), a = lean(zi, y), b = lean(zo, y); return [[xa, y, a], [xa, y, b - r], [xa + r * 0.3, y, b - r * 0.3], [xa + r, y, b], [xb - r, y, b], [xb - r * 0.3, y, b - r * 0.3], [xb, y, b - r], [xb, y, a], [xb - r, y, a - r * 0.4], [xa + r, y, a - r * 0.4], [xa, y, a]]; });
      const o = web(rows, m, name, () => [0, 0, 0]); o.material = m; g.add(o); return o;
    };
    post(FX - 0.092, FX + 0.055, y0 + 0.02, 1.300, 0.872, 0.936, paintDS, 'hingePost'); post(BP - 0.066, BP + 0.014, y0 + 0.02, beltAt(BP) + 0.06, 0.872, 0.936, paintDS, 'bPost'); post(X0 - 0.01, CX + 0.016, y0 + 0.02, beltAt(CX) + 0.01, 0.872, 0.936, paintDS, 'latchPost');
    post(BP - 0.060, BP + 0.010, floorY - 0.01, beltAt(BP) + 0.06, 0.846, 0.884, blackDS, 'bPostTrim'); post(X0 - 0.02, CX + 0.022, floorY - 0.01, beltAt(CX) + 0.045, 0.846, 0.884, blackDS, 'cPostTrim');
    box(FX - 0.094, FX + 0.180, floorY - 0.02, 1.045, 0.836 + K, 0.856 + K, black, 'kickPanel', 0.008); box(FX - 0.172, FX - 0.088, floorY - 0.02, 1.031, 0.822 + K, 0.840 + K, black, 'kickPanel', 0.008);      // it reaches back under the dash end's tan piece (5490)
    // seal around each opening (up to the window line; the frame seal carries on behind the pillar trims)
    const seal = (xa, xb, ya, yb, zt) => { const p = fillet([[xa, ya], [xa, floorY + 0.016], [xb, floorY + 0.016], [xb, yb]], [0, 0.06, 0.06, 0], 8, false); const o = new THREE.Mesh(bead(dense(p, 0.15).map(([x, y]) => [x, y, -lean(zt, y)]), 0.0078, { seg: 7, per: 1.2 }), PM.pocket()); o.name = 'openingSeal'; g.add(o); };
    seal(BP + 0.020, FX - 0.098, beltAt(BP) + 0.01, 1.26, 0.8445); pillarTrims(g, cab, mats); seal(CX + 0.024, BP - 0.074, beltAt(CX) - 0.005, beltAt(BP) + 0.01, 0.8445);
  }
}
