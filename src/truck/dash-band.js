// The brushed band. Its section is a list of ten points [d, c] (d = outward from the front inner crease): five flat faces (points
// 0-1, 2-3, 4-5, 6-7, 8-9) joined by bevels a good millimetre wide, whose rounding catches the light as fine bright lines. It
// changes along the way: a ring round the end vents, a sill with a wide sloping bevel under them, a flat shelf under the upper
// glovebox, a slim lip in front of the screen. Front crease and lower edge of sill and shelf are one straight line (7874, 7875).
import * as THREE from 'three';
import { TM } from './mats.js';
import { DM, ss, lerp, label, labelMesh } from './dash-kit.js';
import { superDuty } from './dash-icons.js';

const SIDE = [[-0.0050, -0.045], [-0.0037, -0.0086], [-0.0029, -0.0070], [0.0030, -0.0006], [0.0048, 0], [0.0200, -0.0010], [0.0212, -0.0020], [0.0258, -0.0088], [0.0266, -0.0104], [0.0290, -0.060]];
const TOP = [[-0.0050, -0.045], [-0.0037, -0.0084], [-0.0029, -0.0068], [0.0030, -0.0002], [0.0048, -0.0009], [0.0190, -0.0125], [0.0202, -0.0140], [0.0265, -0.0380], [0.0272, -0.0404], [0.0355, -0.1180]];
const SILL = [[-0.0150, -0.0800], [-0.0033, -0.0178], [-0.0027, -0.0164], [0.0012, 0.0029], [0.0028, 0.0024], [0.0315, -0.0163], [0.0328, -0.0176], [0.0350, -0.0230], [0.0354, -0.0248], [0.0355, -0.0720]];
const SHELF = [[-0.0150, -0.062], [-0.0012, -0.0034], [-0.0010, -0.0026], [0.0002, -0.0003], [0.0018, -0.0008], [0.0305, -0.0195], [0.0318, -0.0208], [0.0340, -0.0262], [0.0344, -0.0280], [0.0345, -0.075]];
const LIP = [[-0.0050, -0.0150], [-0.0016, -0.0030], [-0.0012, -0.0022], [0.0003, -0.0004], [0.0020, 0], [0.0195, -0.0015], [0.0207, -0.0025], [0.0232, -0.0070], [0.0238, -0.0085], [0.0240, -0.055]];
const TIP = [[-0.0145, -0.0085], [-0.0018, -0.0020], [-0.0012, -0.0014], [0.0003, -0.0004], [0.0020, 0], [0.0215, -0.0008], [0.0225, -0.0014], [0.0238, -0.0030], [0.0242, -0.0042], [0.0243, -0.050]];
/** F: the dash's face frame; surf, add: dash.js's own ways of putting a part in it */
export function buildBand({ F, surf, add }) {
  const mix = (A, B, t) => A.map((p, i) => [lerp(p[0], B[i][0], t), lerp(p[1], B[i][1], t)]), arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }), H = Math.PI / 2;
  const row = ([a, b, c, nx, ny, S, cut = 0]) => S.map(([d, e]) => [a + nx * d + cut * Math.max(0, -d), b + ny * d, c + e]);      // cut: how far the cut end leans inward
  // round the end vent (right-hand side; mirrored for the left), from the end beside the roll of the pad to the start of the shelf
  const ring = (a0) => {
    const A = 0.7305, r1 = 0.026, r2 = 0.044, bT = 0.1655, bB = 0.0290, o = [];
    for (let i = 0; i <= 6; i++) { const a = lerp(a0, A - r1, i / 6); o.push([a, bT, lerp(-0.0225, -0.0090, ss(0.62, 0.72, a)), 0, 1, TOP]); }
    for (const [x, y, nx, ny] of arc(A - r1, bT - r1, r1, H, 0, 14).slice(1)) o.push([x, y, lerp(-0.0040, -0.0090, ny * ny), nx, ny, mix(SIDE, TOP, ss(0.1, 0.95, ny)).map(([d, c], j) => [d, c - (j === 9) * 0.012 * (1 - ss(0.6, 0.95, ny))])]);      // at the pad's corner its side runs on under the narrow strip of tan beside it: it used to stop short, and one saw in (691)
    for (const b of [0.125, 0.110, 0.095, 0.082]) o.push([A, b, -0.0040, 1, 0, SIDE]);
    for (const [x, y, nx, ny] of arc(A - r2, bB + r2, r2, 0, -H, 16)) o.push([x, y, lerp(-0.0040, 0, ny * ny), nx, ny, mix(SIDE, SILL, ss(0.15, 1, -ny))]);
    return o;
  };
  const R = ring(0.6000); for (const a of [0.650, 0.6125]) R.push([a, 0.0290, 0, 0, -1, SILL]);
  // the wide bevel ends in a kink; from there the flat top of the shelf reaches out to the front crease (7874, 7875)
  const Sh = [[0.5935, 0.0280, 0.0032, 0], [0.560, 0.0280, 0.0032, 0], [0.45, 0.0280, 0.0032, 0], [0.33, 0.0280, 0.0034, 0], [0.250, 0.0278, 0.0034, 0], [0.225, 0.0272, 0.0036, 0], [0.210, 0.0266, 0.0050, 0.06], [0.196, 0.0258, 0.0085, 0.18], [0.182, 0.0246, 0.0135, 0.36], [0.168, 0.0230, 0.0190, 0.58], [0.155, 0.0212, 0.0235, 0.78], [0.143, 0.0194, 0.0270, 0.92], [0.131, 0.0178, 0.0288, 1], [0.117, 0.0165, 0.0290, 1], [0.095, 0.0156, 0.0280, 1], [0.050, 0.0148, 0.0268, 1], [0, 0.0145, 0.0262, 1], [-0.050, 0.0145, 0.0258, 1], [-0.085, 0.0145, 0.0250, 1], [-0.106, 0.0148, 0.0245, 1], [-0.122, 0.0151, 0.0234, 1], [-0.136, 0.0157, 0.0218, 1], [-0.150, 0.0167, 0.0193, 1], [-0.165, 0.0180, 0.0156, 1], [-0.180, 0.0195, 0.0114, 1], [-0.195, 0.0212, 0.0070, 1], [-0.210, 0.0231, 0.0026, 1], [-0.224, 0.0250, -0.0014, 1], [-0.2337, 0.0263, -0.0042, 1]];
  // toward the driver it rises, follows the turned panel below it and ends beside the start button, its top face there broad and steep (triangulated from 7875, 5806, 5488)
  for (const [a, b, c, k] of Sh) R.push([a, b, c, 0, -1, a < -0.125 ? mix(LIP, TIP, ss(-0.125, -0.225, a)) : mix(SHELF, LIP, k), 0.96 * Math.max(0, (-0.195 - a) / 0.0387)]);
  const up = (p) => (p[1] > 0.10 ? [Math.sign(p[0]) * 0.4, 0.6, 1] : [Math.sign(p[0]) * 0.2 * (Math.abs(p[0]) > 0.66), -0.2, 1]);
  // every face is flat right up to its bevel, and the bevel turns from one face's normal to the next: that is what glints. The two inner bevels are polished (7874)
  const band = (rows) => {
    const V = (p, q) => new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), N = rows.map((r, i) => r.map((_, j) => { const k = j & ~1; return V(rows[Math.max(0, i - 1)][j], rows[Math.min(rows.length - 1, i + 1)][j]).cross(V(r[k], r[k + 1])).normalize(); }));
    for (const [m, cols, keep] of [[DM.brushed(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], (j) => j !== 1 && j !== 3], [DM.silver(), [1, 2, 3, 4], (j) => j !== 1]]) {
      const o = surf(rows.map((r) => cols.map((j) => r[j])), up, m, 'dashBand'), g = o.geometry, n = g.attributes.normal, C = cols.length, I = g.index.array, idx = [], f = N[20][4].z < 0 ? -1 : 1;      // row 20 stands upright beside the vent and looks at the seats
      for (let q = 0; q < I.length; q += 6) if (keep((q / 6) % (C - 1))) for (let k = 0; k < 6; k++) idx.push(I[q + k]);
      rows.forEach((_, i) => cols.forEach((j, k) => { const v = N[i][j]; n.setXYZ(i * C + k, v.x * f, v.y * f, v.z * f); })); g.setIndex(idx);
    }
  };
  band(R.map(row));
  const L = ring(0.6560); for (const [a, c] of [[0.650, 0], [0.600, 0], [0.5830, -0.0010], [0.5765, -0.0050], [0.5735, -0.0130]]) L.push([a, 0.0290, c, 0, -1, SILL]);
  band(L.map(row).map((r) => r.map(([a, b, c]) => [-a, b, c])));
  // its cut ends, closed with a flat cap of the same metal
  const cap = (r, dir, name) => { const n = r.length, m = [0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / n), q = new THREE.BufferGeometry(), pos = [], N = new THREE.Vector3(...dir), t = [...r, r[0]]; for (let i = 0; i < n; i++) { const u = new THREE.Vector3(...t[i]), v = new THREE.Vector3(...t[i + 1]), w = new THREE.Vector3(...m), f = v.clone().sub(u).cross(w.clone().sub(u)).dot(N) > 0; for (const p of f ? [u, v, w] : [v, u, w]) pos.push(p.x, p.y, p.z); } q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i] * 2, pos[i + 1] * 8])), 2)); q.computeVertexNormals(); add(new THREE.Mesh(q, DM.brushed()), F, 0, 0, 0, name); };
  cap(row(R[0]), [-1, 0, 0], 'dashBandEnd'); cap(row(R[R.length - 1]), [-1, 0, 0], 'dashBandEnd'); cap(row(L[0]).map(([a, b, c]) => [-a, b, c]), [1, 0, 0], 'dashBandEnd'); cap(row(L[L.length - 1]).map(([a, b, c]) => [-a, b, c]), [1, 0, 0], 'dashBandEnd');
  // chrome clasp on each end: a mirror face between two raised bars; round the side its field is dark, with five bright ribs, two short and three long (7874, 5490). On the
  // inside it ends right behind the slope of the ring (7664), at the door just under the edge of the tan flank, which slants (7874)
  for (const s of [-1, 1]) {
    const lift = [[0.1335, 0.0002], [0.1331, 0.0016], [0.1297, 0.0016], [0.1290, 0.0007], [0.1290, 0.0007], [0.1042, 0.0007], [0.1042, 0.0007], [0.1035, 0.0016], [0.1001, 0.0016], [0.0997, 0.0002]], X = 0.7305, C = -0.0040, CL = [[-0.0010, -0.0116], [-0.0038, -0.0112], ...SIDE.slice(1)];
    const rows = (I, J) => lift.slice(...I).map(([b, h]) => J.map((i) => { const [d, c0] = CL[i], c = i > 9 ? lerp(-0.0507, -0.0594, (b - 0.0997) / 0.0338) : c0, inn = i > 0 && i < 4; return [s * (X + d + (inn ? -h : i > 7 ? h : 0)), b, C + c + (i < 4 || i > 9 ? 0 : h * (i > 7 ? 0.4 : 1))]; })), all = CL.map((_, i) => i);
    const o = (p) => [s * (Math.abs(p[0]) > 0.752 ? 1 : 0.05), 0, 0.5];
    surf(rows([0, 5], all), o, TM.chrome(), 'bandClasp'); surf(rows([5, 10], all), o, TM.chrome(), 'bandClasp'); surf(rows([4, 6], all.slice(0, 9)), o, TM.chrome(), 'bandClasp'); surf(rows([4, 6], [8, 9, 10]), [s, 0, 0], DM.piano(), 'claspField');
    for (let i = 0; i < 5; i++) { const b = 0.1262 - i * 0.0046, c1 = i < 2 ? -0.0300 : -0.0400, a = X + 0.0274; add(new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0018, c1 * -1 - 0.0160), DM.silver()), F, s * (a + 0.0006), b, C + (c1 - 0.0160) / 2, 'claspRib'); }
  }
  // SUPER DUTY, engraved in outline on the shelf, which rises a little toward the door: 32.5 cm long, 24 mm deep (7874, 7875 seen square on)
  { const t = 0.0140 / 0.0594, m = -0.0133, o = add(labelMesh(label('sdLine', 1690, 132, (c, w, h) => superDuty(c, w, h, { line: 4 }), false), 0.3250, 0.0254), F, 0.4025, 0.0280 + 0.0010 + (-m - 0.0026 + 0.0033) * t + 0.0003, m, 'dashSuperDuty'); o.rotation.x = -Math.PI / 2 + Math.atan(t); }
}
