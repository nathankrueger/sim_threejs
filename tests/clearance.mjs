// Truck against camper, by their real triangles: runs in the page (tests/clearance.test.mjs hands it over). Returns every pair of parts that cross each other
// with the depth, every truck part inside the camper's own hull, and the gap between the truck's rear end and the camper's box behind it, height by height.
export async function measureClearance() {
  const app = window.__app, { CAMPER: C, TRUCK: K } = await import('/src/layout.js'), { frontXAt } = await import('/src/camper/exterior/contour.js'), root = app.root, V = app.camera.position.constructor, M4 = root.matrixWorld.constructor;
  app.scene.updateMatrixWorld(true); const inv = new M4().copy(root.matrixWorld).invert(), m = new M4(), mi = new M4(), v = new V();
  const shown = (o) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
  const nameOf = (o) => { let own = '', up = ''; for (let p = o; p && p !== root; p = p.parent) if (p.name) { if (!own) own = p.name; else { up = p.name; break; } } return `${up}/${own.replace(/#\d+$/, '')}`; };
  /** all triangles of a group that reach into the box where truck and camper meet, in the rig's frame */
  const LO = [C.rearWallX - 0.7, 0.3, -1.6], HI = [C.noseTipX + 0.1, K.roofLightsY + 0.12, 1.6];
  const collect = (g) => {
    const P = [], id = [], names = []; g.traverse((o) => {
      const G = o.geometry, A = G?.attributes?.position; if (!o.isMesh || !A || !shown(o) || o.material?.visible === false || o.name === 'shellLining' || o.name === 'lining') return;
      const X = G.index, n = Math.min(X ? X.count : A.count, G.drawRange.start + G.drawRange.count), name = nameOf(o); let k = names.indexOf(name); if (k < 0) k = names.push(name) - 1;
      for (let c = 0; c < (o.isInstancedMesh ? o.count : 1); c++) {
        m.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(c, mi); m.multiply(mi); }
        const W = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(m); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
        for (let i = G.drawRange.start; i + 2 < n; i += 3) { const t = [0, 1, 2].map((j) => (X ? X.getX(i + j) : i + j) * 3); let out = false; for (let q = 0; q < 3 && !out; q++) { const a = W[t[0] + q], b = W[t[1] + q], d = W[t[2] + q]; out = Math.max(a, b, d) < LO[q] || Math.min(a, b, d) > HI[q]; } if (out) continue; for (const j of t) P.push(W[j], W[j + 1], W[j + 2]); id.push(k); }
      }
    }); return { P: Float64Array.from(P), id, names, n: id.length };
  };
  const group = (n) => root.getObjectByName(n), T = collect(group('truck')), E = [collect(group('camperExterior')), collect(group('camperInterior'))];
  /** boxes round boxes over a set of triangles */
  const tree = ({ P, n }) => {
    const ix = Uint32Array.from({ length: n }, (_, i) => i), B = new Float64Array(n * 6), mid = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { const a = P[i * 9 + q], b = P[i * 9 + 3 + q], c = P[i * 9 + 6 + q]; B[i * 6 + q] = Math.min(a, b, c); B[i * 6 + 3 + q] = Math.max(a, b, c); mid[i * 3 + q] = (B[i * 6 + q] + B[i * 6 + 3 + q]) / 2; }
    const build = (a, b) => { const box = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]; for (let i = a; i < b; i++) for (let q = 0; q < 3; q++) { box[q] = Math.min(box[q], B[ix[i] * 6 + q]); box[q + 3] = Math.max(box[q + 3], B[ix[i] * 6 + 3 + q]); } if (b - a <= 8) return { box, a, b }; let q = 0; for (let j = 1; j < 3; j++) if (box[j + 3] - box[j] > box[q + 3] - box[q]) q = j; ix.subarray(a, b).sort((i, j) => mid[i * 3 + q] - mid[j * 3 + q]); const c = (a + b) >> 1; return { box, l: build(a, c), r: build(c, b) }; };
    return { top: n ? build(0, n) : null, ix, B };
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** where an edge goes through a triangle */
  const pierce = (p, q, [a, b, c], N) => { const dp = dot(sub(p, a), N), dq = dot(sub(q, a), N); if (dp * dq >= 0) return null; const t = dp / (dp - dq), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; return dot(cross(sub(b, a), sub(x, a)), N) >= 0 && dot(cross(sub(c, b), sub(x, b)), N) >= 0 && dot(cross(sub(a, c), sub(x, c)), N) >= 0 ? x : null; };
  const pairs = {}, note = (k, d, X) => { const e = (pairs[k] ||= { n: 0, depth: 0, min: [9, 9, 9], max: [-9, -9, -9] }); e.n++; e.depth = Math.max(e.depth, d); for (const x of X) x.forEach((c, i) => { e.min[i] = Math.min(e.min[i], c); e.max[i] = Math.max(e.max[i], c); }); };
  const tri = (P, i) => [0, 3, 6].map((k) => [P[i * 9 + k], P[i * 9 + k + 1], P[i * 9 + k + 2]]), through = (t, a, N) => { const d = t.map((p) => dot(sub(p, a), N)); return Math.min(Math.max(...d), -Math.min(...d)); };      // how far t reaches past the plane on its shorter side
  for (const S of E) { const Q = tree(S); if (!Q.top) continue;
    for (let i = 0; i < T.n; i++) { const A = tri(T.P, i), lo = [0, 1, 2].map((q) => Math.min(A[0][q], A[1][q], A[2][q])), hi = [0, 1, 2].map((q) => Math.max(A[0][q], A[1][q], A[2][q])), apart = (b, o = 0) => b[o] > hi[0] || b[o + 3] < lo[0] || b[o + 1] > hi[1] || b[o + 4] < lo[1] || b[o + 2] > hi[2] || b[o + 5] < lo[2], stack = [Q.top]; let NA = null;
      while (stack.length) { const s = stack.pop(); if (apart(s.box)) continue; if (s.l) { stack.push(s.l, s.r); continue; }
        for (let k = s.a; k < s.b; k++) { const j = Q.ix[k]; if (apart(Q.B, j * 6)) continue; const D = tri(S.P, j); NA ||= cross(sub(A[1], A[0]), sub(A[2], A[0])); const ND = cross(sub(D[1], D[0]), sub(D[2], D[0])), la = Math.hypot(...NA), ld = Math.hypot(...ND); if (la < 1e-12 || ld < 1e-12) continue;
          const X = []; for (let e = 0; e < 3; e++) { const x = pierce(A[e], A[(e + 1) % 3], D, ND), y = pierce(D[e], D[(e + 1) % 3], A, NA); if (x) X.push(x); if (y) X.push(y); } if (!X.length || X.every((x) => app.pointInCut(v.set(...x)))) continue;
          const d = Math.min(through(A, D[0], ND) / ld, through(D, A[0], NA) / la); if (d > 0.0005) note(`${T.names[T.id[i]]} × ${S.names[S.id[j]]}`, d, X); } } } }
  // a part that lies wholly inside the camper crosses nothing: every corner of the truck against the camper's outline in numbers
  const boxFront = (y) => C.rearLower.frontLowX + (C.rearLower.frontX - C.rearLower.frontLowX) * (y - C.rearLowerBottomY) / (C.wingBottomY - C.rearLowerBottomY), inside = {};
  for (let i = 0; i < T.n * 3; i++) { const x = T.P[i * 3], y = T.P[i * 3 + 1], z = Math.abs(T.P[i * 3 + 2]); let d = 0;
    if (y < C.wingBottomY + 0.02) d = Math.max(d, Math.min(boxFront(y) - x, x - C.rearWallX, y - C.rearLowerBottomY, 1.19 - z));                                    // the box behind the truck
    d = Math.max(d, Math.min(x + 1.3, C.basementFrontX - x, y - C.yB, C.wingBottomY + 0.02 - y, C.basementHalfWidth - z), Math.min(x + 1.3, -0.545 - x, y - C.yB, C.wingBottomY + 0.02 - y, C.basementHalfWidth + 0.09 - z));      // the tub in the bed
    d = Math.max(d, Math.min(frontXAt(y, z) - x, x - C.rearWallX, y - C.wingBottomY, 1.2 - z), Math.min(C.noseProfile.lowerFront.x - x, x - C.rearWallX, y - C.caboverUndersideY, 1.2 - z));      // the wide body and the cabover
    if (d > 0.002) { const k = T.names[T.id[(i / 3) | 0]], e = (inside[k] ||= { n: 0, depth: 0, at: null }); e.n++; if (d > e.depth) { e.depth = d; e.at = [x, y, T.P[i * 3 + 2]].map((q) => +q.toFixed(3)); } } }
  // the gap behind the truck: at every centimetre of height the rearmost point of the truck beside the tub and the foremost of the box, for each side
  const slice = (S, y, s, z0, z1, x0, x1, skip) => { const out = []; for (let i = 0; i < S.n; i++) { if (skip?.test(S.names[S.id[i]])) continue; const o = i * 9, P = S.P; if ((P[o + 1] < y && P[o + 4] < y && P[o + 7] < y) || (P[o + 1] > y && P[o + 4] > y && P[o + 7] > y)) continue; const q = []; for (let e = 0; e < 3; e++) { const a = o + e * 3, b = o + ((e + 1) % 3) * 3; if ((P[a + 1] - y) * (P[b + 1] - y) < 0) { const t = (y - P[a + 1]) / (P[b + 1] - P[a + 1]); q.push([P[a] + (P[b] - P[a]) * t, s * (P[a + 2] + (P[b + 2] - P[a + 2]) * t)]); } } if (q.length < 2) continue;
      const [a, b] = q, n = 6; for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (z >= z0 && z <= z1 && x >= x0 && x <= x1) out.push([x, z, S.names[S.id[i]]]); } } return out; };
  const gap = {}; for (const [side, s] of [['passenger', 1], ['driver', -1]]) gap[side] = Array.from({ length: 28 }, (_, i) => 0.985 + i * 0.02).map((y) => {
    const t = slice(T, y, s, 0.74, 1.19, -1.45, -1.05, /tiedowns|torklift|fastgun/i).reduce((a, b) => (!a || b[0] < a[0] ? b : a), null), c = slice(E[0], y, s, 0.74, 1.19, -1.45, -1.10, /jack|tiedown/i).reduce((a, b) => (!a || b[0] > a[0] ? b : a), null);
    return t && c && { y: +y.toFixed(3), gap: +(t[0] - c[0]).toFixed(4), truck: +t[0].toFixed(4), camper: +c[0].toFixed(4), what: t[2], and: c[2] }; }).filter(Boolean);
  // the recess between the bumper and the camper's underside, looked into from behind, from both sides and from low down: every line of sight must end on something dark
  // before it comes out again (one-sided faces seen from behind count as holes, as they do on the screen)
  const recess = { rays: 0, holes: [], bright: {} }, ray = app.picker?.ray;
  if (ray) { const d = new V(), P = new V(), rig = [group('truck'), group('camperExterior')], keep = [ray.near, ray.far]; ray.camera = app.camera;
    for (const ex of [-3.4, -2.0]) for (const ey of [0.35, 0.80, 0.93]) for (const ez of [-2.2, -0.9, 0, 0.9, 2.2]) for (let k = 0; k <= 12; k++) for (const y of [0.915, 0.945]) {
      P.set(ex, ey, ez).applyMatrix4(root.matrixWorld); d.set(-1.225, y, -0.80 + k * 1.60 / 12).applyMatrix4(root.matrixWorld).sub(P); const L = d.length(); ray.set(P, d.normalize()); ray.near = 0; ray.far = L + 2.5; const h = ray.intersectObjects(rig, true).find((q) => shown(q.object) && q.object.material?.visible !== false); recess.rays++;
      if (!h) { recess.holes.push([ex, ey, ez, +y.toFixed(3), +(-0.80 + k * 1.60 / 12).toFixed(2)]); continue; } if (h.distance < L + 0.004) continue;      // stopped by the bumper, a rod or the steps in front of the recess
      const p = h.point.clone().applyMatrix4(inv), c = h.object.material.color, n = nameOf(h.object); if (n.startsWith('camper') || p.y > C.rearLowerBottomY - 0.02) continue; if (n.startsWith('tailLamp')) continue; if (p.x > -1.0) recess.holes.push([ex, ey, ez, +y.toFixed(3), +(-0.80 + k * 1.60 / 12).toFixed(2), n]); else if (c && Math.max(c.r, c.g, c.b) > 0.04 || h.object.material.clearcoat > 0) recess.bright[n] = (recess.bright[n] || 0) + 1; }
    [ray.near, ray.far] = keep; }
  return { count: { truck: T.n, camper: E.map((e) => e.n) }, pairs, inside, gap, recess };
}
