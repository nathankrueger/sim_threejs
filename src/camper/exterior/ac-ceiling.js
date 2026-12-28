// Air conditioner, the part inside: a white moulded shroud on the ceiling with soft, waisted sides.
//   3076 shows it square from below; the four ceiling lights in the same picture (known places) give its scale and position.
//   5576 shows the end toward the bed and the driver side, 3103 the underside from close by.
//   measured: 536 x 600 mm, barrel-shaped outline; flat underside narrowest in the middle; perforated return grille across the
//   front; two knobs on a plate with five slots either side; an air door with a finger notch in both end faces, 164 mm wide;
//   a flap 171 mm long let into each side, hinged along its top edge (user). Depth 72 mm from 5576.
//   inferred: wording and ticks on the plate (only two short dark lines can be seen), how far doors and flaps open, what is behind them.
// Millimetres, seen from below as in 3076: x to the driver side, y toward the front, z down from the ceiling.
import * as THREE from 'three';
import { arcs, rrect, inset, moulded } from '../../core/moulded.js';
import { mergeGeometries } from '../../core/geom.js';
import { markDynamic } from './merge.js';

export const PLACE = { x: 0.349, z: 0.0 };                      // centre of the unit in the room
const mm = 0.001, DEEP = 72, DOOR = 82, VENT = [-94, 77], SHARE = THREE.MathUtils.smoothstep;
// the wall between ceiling and underside: [share of the way in, depth], begun inside the ceiling, which falls away on both sides of the ridge (a square piece closed that gap before, and its corners stood out like ears: owner, 730); ends stand up steeply, sides bulge out, dip and climb to the underside
const END = [[0, -24], [0, 4], [0.01, 8], [0.04, 14], [0.09, 20], [0.13, 28], [0.19, 38], [0.27, 48], [0.36, 56], [0.47, 62], [0.59, 66.5], [0.72, 69.6], [0.85, 71.3], [0.94, 71.9], [1, DEEP]];
const FLANK = [[0, -24], [0, 7], [0, 16], [0.03, 26], [0.09, 36], [0.18, 45], [0.28, 52], [0.40, 57], [0.53, 60], [0.65, 61], [0.735, 60.6], [0.82, 62.5], [0.90, 67], [0.96, 71], [1, DEEP]];
const DR = [2, 9], VR = [1, 9];                                    // rows covered by the end doors and by the side flaps

const outer = { half: (y) => 268 - 0.000251 * y * y + 0.0254 * y, end: (x, s) => (s > 0 ? 300 - 9 * (x / 200) ** 2 : -300 + 14 * (x / 200) ** 2), r: 62 };
const under = { half: (y) => 200 + 32 * Math.min(1.1, Math.abs(y - 10) / 232) ** 1.7, end: (x, s) => (s > 0 ? 272 - 7 * (x / 200) ** 2 : -268 + 10 * (x / 200) ** 2), r: 38 };
/** One turn round an outline, counter-clockwise from the rear end of the +x side; every outline gives the same number of points. */
const SIDE_Y = [-150, -132, -116, -104, VENT[0], -80, -64, -46, -28, -8, 12, 30, 46, 62, VENT[1], 90, 104, 118, 134, 150], END_X = [150, 128, 108, 94, DOOR, 68, 54, 40, 30, 22, 17, 15.5, 13, 9, 4.5, 0].flatMap((v, i, a) => [v]).concat([-4.5, -9, -13, -15.5, -17, -22, -30, -40, -54, -68, -DOOR, -94, -108, -128, -150]);
function turn(o) {
  const P = [], tag = [], yt = o.end(o.half(230) - o.r, 1) - o.r, yb = o.end(o.half(-230) - o.r, -1) + o.r;
  const corner = (sx, sy) => { const y0 = sy > 0 ? yt : yb, cx = o.half(y0) - o.r, y1 = o.end(cx, sy), A = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; A.push([sx * (cx + o.r * Math.cos(a)), y0 + (y1 - y0) * Math.sin(a)]); } return A; };
  const push = (L, t) => L.forEach((p) => { P.push(p); tag.push(t); });
  push(SIDE_Y.map((y) => [o.half(y), y]), 'r'); push(corner(1, 1), 'c'); push(END_X.map((x) => [x, o.end(x, 1)]), 'f'); push(corner(-1, 1).reverse(), 'c');
  push(SIDE_Y.slice().reverse().map((y) => [-o.half(y), y]), 'l'); push(corner(-1, -1), 'c'); push(END_X.slice().reverse().map((x) => [x, o.end(x, -1)]), 'b'); push(corner(1, -1).reverse(), 'c');
  return { P, tag };
}

const g3 = (pos, uv = null) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v) => v * mm), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv ?? new Float32Array(pos.length / 3 * 2), 2)); return g; };
const flat = (g) => { g.computeVertexNormals(); return g; };
/** Flat plate at depth z with holes, facing down into the room; uv = place over `box` [x0, y0, x1, y1]. */
function plate(loop, holes, z, box = [0, 0, 1, 1]) {
  const V = (l) => l.filter((p, k) => { const o = l[(k + 1) % l.length]; return Math.hypot(p[0] - o[0], p[1] - o[1]) > 1e-3; }).map(([x, y]) => new THREE.Vector2(x, y)), ccw = (l) => (THREE.ShapeUtils.area(l) < 0 ? l.reverse() : l), c = ccw(V(loop)), H = holes.map((h) => ccw(V(h)).reverse()), all = [c, ...H].flat(), pos = [], uv = [];
  for (const f of THREE.ShapeUtils.triangulateShape(c, H)) { const [a, b, d] = f.map((i) => all[i]), up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) > 0; for (const p of up ? [a, b, d] : [a, d, b]) { pos.push(p.x, p.y, z); uv.push((p.x - box[0]) / (box[2] - box[0]), (p.y - box[1]) / (box[3] - box[1])); } }
  return flat(g3(pos, uv));
}
/** Inner wall of a well from the rim at z0 up to z1 (toward the ceiling), drawn in by `i`. */
const well = (loop, z0, z1, i = 0) => { const a = loop(0), b = loop(i), pos = []; for (let k = 0; k < a.length; k++) { const n = (k + 1) % a.length, p = [...a[k], z0], q = [...a[n], z0], r = [...b[n], z1], s = [...b[k], z1]; pos.push(...p, ...q, ...s, ...q, ...r, ...s); } return flat(g3(pos)); };
const rr = (w, h, r, cx, cy, n = 5) => { const f = rrect(w, h, r, { cx, cy, n }); return (i = 0) => f(i); };
const canvas = (w, h, k) => { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return { g, t }; };

/** Build the unit in `host` (origin on the ceiling, world axes). Returns its parts and setters (0 closed … 1 open). */
export function buildCeilingUnit(host) {
  const u = new THREE.Group(); u.name = 'acCeilingUnit'; host.add(u);
  u.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
  const white = new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.46 }), dark = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.95 }), duct = new THREE.MeshStandardMaterial({ color: 0x24211d, roughness: 0.95, side: THREE.DoubleSide });
  const add = (geo, m, to = u) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

  // ---- the skin as one grid, so that doors and flaps keep its exact shape and shading ----
  const A = turn(outer), B = turn(under), N = A.P.length, R = END.length, grid = [];
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) {
    const [x0, y0] = A.P[i], [x1, y1] = B.P[i], side = A.tag[i] === 'r' || A.tag[i] === 'l' ? 1 - SHARE(Math.abs(y0 + 8), 98, 150) : 0, k = END[j][0] + (FLANK[j][0] - END[j][0]) * side, d = END[j][1] + (FLANK[j][1] - END[j][1]) * side; grid.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, d]);
  }
  const idx = []; for (let j = 0; j < R - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const whole = g3(grid.flat()); whole.setIndex(idx); whole.computeVertexNormals();
  const nrm = whole.attributes.normal; for (let i = 0; i < N; i++) { const q = (R - 1) * N + i; nrm.setXYZ(q, 0, 0, 1); }
  const inPatch = (i, j) => { const n = (i + 1) % N, t = A.tag[i]; if (t !== A.tag[n]) return null; const [x, y] = A.P[i], [xn, yn] = A.P[n], e = 0.01; if ((t === 'f' || t === 'b') && Math.max(Math.abs(x), Math.abs(xn)) <= DOOR + e && j >= DR[0] && j < DR[1]) return t; if ((t === 'r' || t === 'l') && Math.min(y, yn) >= VENT[0] - e && Math.max(y, yn) <= VENT[1] + e && j >= VR[0] && j < VR[1]) return t; return null; };
  const cells = { shell: [], f: [], b: [], r: [], l: [] }; for (let j = 0; j < R - 1; j++) for (let i = 0; i < N; i++) cells[inPatch(i, j) ?? 'shell'].push([i, j]);
  const vert = (i, j) => { const q = j * N + i % N; return { p: grid[q], n: [nrm.getX(q), nrm.getY(q), nrm.getZ(q)] }; };
  const shell = { p: [], n: [] }; for (const [i, j] of cells.shell) { const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); for (const v of [a, b, d, b, c, d]) { shell.p.push(...v.p); shell.n.push(...v.n); } }
  const skin = g3(shell.p); skin.setAttribute('normal', new THREE.Float32BufferAttribute(shell.n, 3));

  // ---- underside: grille frame, control plate and the two slot panels are let into it ----
  const grilleO = (() => { const c = [[221, 250], [-221, 250], [-191, 122], [191, 122]], o = []; c.forEach((p, k) => { const a = c[(k + 3) % 4], b = c[(k + 1) % 4], r = k < 2 ? 26 : 44, to = (q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * r / L, p[1] + (q[1] - p[1]) * r / L]; }, s = to(a), e = to(b); for (let i = 0; i <= 8; i++) { const t = i / 8, v = 1 - t; o.push([v * v * s[0] + 2 * v * t * p[0] + t * t * e[0], v * v * s[1] + 2 * v * t * p[1] + t * t * e[1]]); } }); return inset(o); })();
  const plateO = rr(134, 95, 3, 0, 51.5, 3), panels = [-1, 1].map((s) => rr(112, 118, 11, s * 124, 47.5)), slots = [-1, 1].flatMap((s) => [85, 104.5, 124, 143.5, 163].map((c) => rr(9.4, 101, 3.2, s * c, 47.5, 4)));
  const base = [skin, plate(B.P, [grilleO(0), plateO(0), ...panels.map((p) => p(0))], DEEP), well(grilleO, DEEP, DEEP - 3, 1.2), well(plateO, DEEP, DEEP - 1.2, 0.3), ...panels.map((p) => well(p, DEEP, DEEP - 0.9, 0.7)), ...panels.map((p, k) => plate(p(0.7), slots.slice(k * 5, k * 5 + 5).map((q) => q(0)), DEEP - 0.9)), ...slots.map((q) => well(q, DEEP - 0.9, DEEP - 7))];
  // every slot is a slanting trough that ends in a narrow opening along its +x edge (3103)
  const slit = []; for (const q of slots) { const c = q(0), x0 = Math.min(...c.map((p) => p[0])), x1 = Math.max(...c.map((p) => p[0])), y0 = 47.5 - 50.5, y1 = 47.5 + 50.5, m = x1 - 2.0; base.push(flat(g3([x0, y0, DEEP - 1.3, m, y0, DEEP - 5.6, m, y1, DEEP - 5.6, x0, y0, DEEP - 1.3, m, y1, DEEP - 5.6, x0, y1, DEEP - 1.3]))); slit.push(flat(g3([m, y0, DEEP - 6.4, x1, y0, DEEP - 6.4, x1, y1, DEEP - 6.4, m, y0, DEEP - 6.4, x1, y1, DEEP - 6.4, m, y1, DEEP - 6.4]))); }
  const body = add(mergeGeometries(base), white); body.name = 'acCeilingHousing'; add(mergeGeometries(slit), dark);

  // perforated grille: hexagonal holes 8.6 mm apart, drawn with their lit lower edge, so that they melt into an even grey far away
  const gb = [-222, 121, 222, 251], G = canvas(444, 130, 5), c = G.g; c.fillStyle = '#e6e4de'; c.fillRect(0, 0, 444, 130);
  { const F = grilleO(9.5), inside = (x, y) => { let k = false; for (let i = 0, j = F.length - 1; i < F.length; j = i++) if ((F[i][1] > y) !== (F[j][1] > y) && x < (F[j][0] - F[i][0]) * (y - F[i][1]) / (F[j][1] - F[i][1]) + F[i][0]) k = !k; return k; }, hex = (x, y, r) => { c.beginPath(); for (let k = 0; k < 6; k++) c[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(k * Math.PI / 3), y + r * Math.sin(k * Math.PI / 3)); c.closePath(); }, px = 8.6 * Math.sqrt(3) / 2;
    c.lineJoin = 'round'; for (let i = -30; i <= 30; i++) for (let j = -2; j < 18; j++) { const x = i * px, y = 121 + j * 8.6 + (i & 1 ? 4.3 : 0); if (!inside(x, y)) continue; const X = x - gb[0], Y = gb[3] - y; c.fillStyle = 'rgba(255,255,253,0.95)'; hex(X, Y + 0.45, 3.35); c.fill(); c.fillStyle = '#8a857b'; hex(X, Y, 3.0); c.fill(); c.fillStyle = '#453f37'; hex(X, Y - 0.35, 2.55); c.fill(); } }
  const grille = add(plate(grilleO(1.2), [], DEEP - 3, gb), new THREE.MeshStandardMaterial({ map: G.t, roughness: 0.5 })); grille.name = 'acGrille';

  // control plate: a little glossier than the shroud
  const pb = [-67, 4, 67, 99], C = canvas(134, 95, 12), q = C.g, X = (x) => x - pb[0], Y = (y) => pb[3] - y; q.fillStyle = '#e9e8e2'; q.fillRect(0, 0, 134, 95); q.fillStyle = q.strokeStyle = '#3b3c3e';
  const word = (t, x, y, h, al = 'center') => { q.save(); q.translate(X(x), Y(y)); q.scale(0.1, 0.1); q.font = `bold ${h * 14}px Arial, "Liberation Sans", sans-serif`; q.textAlign = al; q.textBaseline = 'middle'; q.fillText(t, 0, 0); q.restore(); };
  word('LOW', -58, 88, 2, 'left'); word('COOL', -58, 84, 2, 'left'); q.lineWidth = 0.35; for (const [k, a0, a1, n] of [[-34, 40, 220, 5], [34, -40, 220, 14]]) for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; q.beginPath(); q.moveTo(X(k + Math.cos(a) * 24.4), Y(65 + Math.sin(a) * 24.4)); q.lineTo(X(k + Math.cos(a) * 26.4), Y(65 + Math.sin(a) * 26.4)); q.stroke(); }
  for (const [x, a] of [[-21, 1], [19.5, 0.45]]) { q.fillStyle = `rgba(28,26,22,${a})`; q.beginPath(); q.arc(X(x), Y(19.8), 1.7, 0, 7); q.fill(); }
  const dish = [-34, 34].map((k) => rr(45, 45, 22.5, k, 65, 12)), panel = add(plate(plateO(0.3), dish.map((d) => d(0)), DEEP - 1.2, pb), new THREE.MeshStandardMaterial({ map: C.t, roughness: 0.24 }));
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0e, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1 }), knobM = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.42 });
  add(mergeGeometries(dish.flatMap((d) => [well(d, DEEP - 1.2, DEEP - 6, 1.6), plate(d(1.6), [], DEEP - 6)])), gloss);
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r * mm, z * mm)), 40).rotateX(Math.PI / 2);
  const blade = (() => { const o = arcs([[0.0133, 0.0012, 0.0023, 0], [-0.0128, 0.0018, 0.0028, Math.PI / 2], [-0.0128, -0.0018, 0.0028, Math.PI], [0.0133, -0.0012, 0.0023, Math.PI * 1.5]], 5); return moulded(inset(o), [[0, -0.0016], [0.010, -0.0004], [0.0170, 0.0002], [0.0184, 0.0008], [0.0190, 0.0019]], [1, 1], { crease: 0.7 }); })();
  const knobs = [-34, 34].map((k) => { const h = new THREE.Group(); h.position.set(k * mm, 65 * mm, (DEEP - 6) * mm); u.add(h); markDynamic(h); const m = add(mergeGeometries([lathe([[17.2, 0], [17.2, 4.4], [16.4, 5.6], [14.6, 6.2], [0, 6.4]]), blade.clone().translate(0, 0, 0.0060)].map((o) => (o.index ? o.toNonIndexed() : o))), knobM, h); add(moulded(rrect(0.0100, 0.0011, 0.0004, { cx: 0.0085, n: 2 }), [[0.0240, 0], [0.02512, 0]], [1, 1]), new THREE.MeshStandardMaterial({ color: 0xe9e9e6, roughness: 0.5 }), h); return { h, m }; });
  add(moulded(rrect(0.0120, 0.0062, 0.0014, { cy: 0.0198, n: 3 }), [[0.070, 0], [0.0765, 0.0003], [0.0778, 0.0010], [0.0782, 0.0020]], [1, 1]), white);   // small white slide between the two holes (5576)

  const joints = [];
  // ---- moving patches: outer skin, a 2.4 mm thick edge, an inner skin ----
  const patch = (key, reshape) => {
    const L = cells[key], I = [...new Set(L.flatMap(([i]) => [i, (i + 1) % N]))], J = [Math.min(...L.map((o) => o[1])), Math.max(...L.map((o) => o[1])) + 1], first = I.find((i) => !L.some(([k]) => (k + 1) % N === i)), W = I.length, H = J[1] - J[0] + 1, V = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = vert(first + i, J[0] + j); V.push({ p: v.p.slice(), n: v.n }); }
    const at = (i, j) => V[j * W + i], mid = V.reduce((a, v) => a.map((s, k) => s + v.p[k] / V.length), [0, 0, 0]);
    const edge = []; for (let i = 0; i < W; i++) edge.push([i, 0]); for (let j = 1; j < H; j++) edge.push([W - 1, j]); for (let i = W - 2; i >= 0; i--) edge.push([i, H - 1]); for (let j = H - 2; j > 0; j--) edge.push([0, j]);
    const loop = edge.map(([i, j]) => at(i, j).p.slice());                       // the opening's rim, before the patch is trimmed
    // the joint: a soft dark line drawn on a 5 mm strip along the rim (a real half-millimetre gap would break up into dots a few steps away)
    { const sp = [], su = [], E = edge.map(([i, j]) => at(i, j)), M = E.length, q = E.map((v, k) => { const o = E[(k + 1) % M].p, l = E[(k + M - 1) % M].p, t = new THREE.Vector3(...o).sub(new THREE.Vector3(...l)).normalize(), n = new THREE.Vector3(...v.n), out = t.cross(n).multiplyScalar(2.5), c = new THREE.Vector3(...v.p).addScaledVector(n, 0.22); return [c.clone().add(out), c.sub(out)]; });
      for (let k = 0; k < M; k++) { const [a, b] = q[k], [d, e] = q[(k + 1) % M]; for (const [v, u] of [[a, 0], [b, 1], [d, 0], [d, 0], [b, 1], [e, 1]]) { sp.push(v.x, v.y, v.z); su.push(u, 0.5); } } joints.push(flat(g3(sp, su))); }
    reshape?.(at, W, H);
    const pos = [], nor = [], tri = (a, b, d, m) => { for (const v of [a, b, d]) { pos.push(...v.p); nor.push(...(m ?? v.n)); } }, back = V.map((v) => ({ p: v.p.map((s, k) => s - v.n[k] * 2.4), n: v.n.map((s) => -s) }));
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; tri(V[a], V[b], V[d]); tri(V[b], V[e], V[d]); tri(back[a], back[d], back[b]); tri(back[b], back[d], back[e]); }
    const va = new THREE.Vector3(), vb = new THREE.Vector3(); edge.forEach(([i, j], k) => { const [i2, j2] = edge[(k + 1) % edge.length], a = V[j * W + i], b = V[j2 * W + i2], d = back[j * W + i], e = back[j2 * W + i2]; va.set(...b.p).sub(vb.set(...a.p)); vb.set(...a.n).cross(va).negate().normalize(); const m = [vb.x, vb.y, vb.z]; tri(a, d, b, m); tri(b, d, e, m); });
    const g = g3(pos); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return { g, loop, mid };
  };
  const funnel = (loop, to) => { const pos = [], b = loop.map(to), c0 = b.reduce((a, p) => a.map((s, k) => s + p[k] / b.length), [0, 0, 0]); loop.forEach((p, k) => { const n = (k + 1) % loop.length; pos.push(...p, ...b[k], ...loop[n], ...loop[n], ...b[k], ...b[n], ...b[k], ...c0, ...b[n]); }); return flat(g3(pos)); };
  const hung = (geo, at) => { const h = new THREE.Group(); h.position.set(...at.map((v) => v * mm)); u.add(h); markDynamic(h); return { h, m: add(geo.translate(...at.map((v) => -v * mm)), white, h) }; };
  const doors = {}, flaps = {};
  for (const [key, s] of [['f', 1], ['b', -1]]) {
    const p = patch(key, (at, W, H) => { for (let i = 0; i < W; i++) { const x = at(i, H - 1).p[0], h = Math.abs(x) < 17 ? 8.5 * Math.sqrt(1 - (x / 17) ** 2) : 0; if (h <= 0) continue; const a = at(i, H - 1), b = at(i, H - 2), L = Math.hypot(...a.p.map((v, k) => v - b.p[k])), t = Math.min(0.94, h / L); a.p = a.p.map((v, k) => v + (b.p[k] - v) * t); } });   // finger notch in the lower edge
    add(funnel(p.loop.map(([x, y, z]) => [x * 1.003, y, z]), ([x, y, z]) => [x * 0.97, s * 222, Math.min(z, 58)]), duct); const yh = Math.max(...p.loop.map((o) => s * o[1])); doors[key] = { ...hung(p.g, [0, s * (yh - 2.4), 8]), s };
    { const e = outer.end(0, s) - s * 24, sc = []; for (let i = 0; i < 12; i++) { const a = -20 + i * 40 / 12, b = a + 40 / 12, f = (x) => e + s * 9 * (x / 20) ** 2, P = [[a, f(a), 46], [b, f(b), 46], [b, f(b), 63], [a, f(a), 63]]; for (const k of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) sc.push(...P[k]); } add(flat(g3(sc)).translate(0, -s * (yh - 2.4) * mm, -8 * mm), white, doors[key].h); }   // the hollow for the fingertip, part of the door
  }
  for (const [key, s] of [['r', 1], ['l', -1]]) {
    const p = patch(key), xh = Math.max(...p.loop.map((o) => s * o[0])), zh = Math.min(...p.loop.map((o) => o[2]));
    add(funnel(p.loop.map(([x, y, z]) => [x, y * 1.003, z]), ([x, y, z]) => [s * 180, y, Math.min(56, Math.max(4, z))]), duct); flaps[key] = { ...hung(p.g, [s * (xh - 2.4), 0, zh + 1]), s };     // hinged along its upper edge, swings out and up like an overhead cabinet (user)
  }
  { const J = canvas(64, 4, 1), j = J.g, q = j.createLinearGradient(0, 0, 64, 0); [[0, 0], [0.3, 0.05], [0.42, 0.35], [0.47, 0.8], [0.53, 0.8], [0.58, 0.35], [0.7, 0.05], [1, 0]].forEach(([t, v]) => q.addColorStop(t, `rgba(38,34,29,${v})`)); j.fillStyle = q; j.fillRect(0, 0, 64, 4);
    const m = add(mergeGeometries(joints), new THREE.MeshStandardMaterial({ map: J.t, transparent: true, depthWrite: false, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.castShadow = false; m.userData.noCast = m.userData.noPick = true; m.name = 'acJoints'; }
  return {
    at: u, fixed: [body, grille, panel, ...knobs.map((k) => k.m)], front: doors.f.m, rear: doors.b.m, driver: flaps.r.m, passenger: flaps.l.m,
    door: (which, k) => { const d = which === 'front' ? doors.f : doors.b; d.h.rotation.x = -d.s * k * 0.80; },
    flap: (which, k) => { const d = which === 'driver' ? flaps.r : flaps.l; d.h.rotation.y = d.s * k * 1.15; },
    knob: (n, a) => { knobs[n].h.rotation.z = a; },
  };
}
