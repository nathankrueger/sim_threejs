// Steering wheel, column shroud, column shifter and turn stalk (photos 5490, 7664, 1524, 5488, 7874, 7875, 5806).
// Wheel frame: x right, y up, z toward the driver, z = 0 in the middle of the rim. One satin carrier runs as an arch over the top
// of the airbag cover from spoke to spoke and down into a wide loop with a brushed lip; the pebbled cover lies inside the
// rim's outline, between two black key fields. The column's parts are placed by points triangulated from the photos.
// The wheel's outlines and depths are measured (owner: "shape of the wheel looks really off"): the camera of 5490 was found from the rim (off by less than 1 mm all round), and since the wheel is
// its own mirror image, every edge seen on the left and on the right gives its depth as well. The hub is a deep dish: cover and key fields stand level with the rim's front, but the arch over the
// cover, the shoulders beside it and the top of the loop lie up to 4 cm lower, and from there the loop climbs toward the driver until it lies on the rim.
import * as THREE from 'three';
import { TM, fordOvalMat } from './mats.js';
import { OVAL, fordLetters } from './ford-oval.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { fillet, relief, sdf } from './sculpt.js';
import { DM, std, ss, lerp, grainUV, label, labelMesh, skin, threadRibbon, toFront } from './dash-kit.js';
import { ICON } from './dash-icons.js';

/** round tube of varying radius: pts [x, y, z], r(t) → [side, up] half sizes */
function limb(pts, r, { seg = 28, sides = 20, e = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), fr = c.computeFrenetFrames(seg), rows = [], P = new THREE.Vector3(), mid = new Map(); let U = null;
  for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, P); const T = fr.tangents[i]; if (!U) { U = new THREE.Vector3(0, 0, 1).cross(T).normalize(); } else { U.addScaledVector(T, -U.dot(T)).normalize(); } const V = new THREE.Vector3().crossVectors(T, U), [a, b] = r(t), row = []; for (let k = 0; k <= sides; k++) { const q = (k / sides) * Math.PI * 2, cs = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** e, sn = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** e; const v = [P.x + (U.x * cs * a + V.x * sn * b), P.y + (U.y * cs * a + V.y * sn * b), P.z + (U.z * cs * a + V.z * sn * b)]; mid.set(v, P.clone()); row.push(v); } rows.push(row); }
  const flat = rows.flat(); return skin(rows, (p) => { let m = null, d = 1e9; for (let i = 0; i < flat.length; i += sides + 1) { const q = mid.get(flat[i]), e2 = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (e2 < d) { d = e2; m = q; } } return [p[0] - m.x, p[1] - m.y, p[2] - m.z]; });
}
/** lathe about +z that faces outward (profile [r, z] from the foot up) */
function turned(P, seg = 36) { const g = new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), seg); g.rotateX(Math.PI / 2); g.deleteAttribute('uv'); return g; }

// what the wheel is made of (5490, 7664; owner, 668): smooth leather with a soft sheen, its grain only to be seen close up, a carrier in satin gunmetal a shade lighter than the grained cover, a lip of brushed metal a shade lighter still, light grey lacing
const wheelMat = {
  carrier: () => std('wheelSatin', { color: 0x47494d, roughness: 0.34, metalness: 0.55 }),
  pad: () => { const m = std('wheelCover', { color: 0x2b2c2e, roughness: 0.56 }); if (!m.bumpMap) { m.bumpMap = DM.pad().bumpMap; m.bumpScale = 0.36; } return m; },
  lip: () => { const b = DM.brushed(), m = std('wheelLip', { roughness: b.roughness, metalness: b.metalness, map: b.map, roughnessMap: b.roughnessMap }); m.color.setScalar(2.0); m.userData.unique = true; return m; },      // the band's metal, lighter; unique: merge.js reads colours up to white only
  lace: () => { const m = std('wheelLace', { color: 0x8f939a, roughness: 0.7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); if (!m.alphaMap) m.alphaMap = DM.thread().alphaMap; return m; },
};
let hide = null; const leather = (m) => { if (hide) return hide; hide = m.clone(); hide.name = 'wheelLeather'; hide.color.set(0xd6d9de); hide.roughness = 0.74; hide.normalScale.set(0.04, 0.04); hide.sheen = 0.10; return hide; };

export function buildWheel(black) {
  const rimMat = leather(black);
  const w = new THREE.Group(), R = 0.180, T = 0.0172;
  const add = (m, x, y, z, name, parent = w) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // rim: a little fuller at ten-and-two and four-and-eight, where the hands go; leather uv in metres, so the pebble is as long as it is wide
  const bump = (a) => { let k = 0; for (const c of [0.62, Math.PI - 0.62, -0.52, Math.PI + 0.52]) { let d = Math.abs(a - c); d = Math.min(d, Math.PI * 2 - d); k += 1 - ss(0.16, 0.42, d); } return k; }, tube = (a) => T * (1 + 0.05 * bump(a));
  const rim = new THREE.TorusGeometry(R, T, 20, 160), p = rim.attributes.position, uv = rim.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = tube(a) / T, rr = Math.hypot(x, y), q = R + (rr - R) * k; p.setXYZ(i, (x / rr) * q, (y / rr) * q, p.getZ(i) * 1.10 * k); uv.setXY(i, uv.getX(i) * Math.PI * 2 * R * 12, uv.getY(i) * Math.PI * 2 * T * 1.05 * 12); } 
  // the leather's joints: a tight dark seam at half past one, half past ten and below; the lower piece is turned under there, its soft fold catches the light (7664, 5490)
  for (const s of [-1, 1]) for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const r = tube(a), fold = new THREE.LatheGeometry([[-0.0002, 0], [0.00020, 0.0003], [0.00032, 0.0009], [0.00020, 0.0018], [-0.00005, 0.0032]].map(([h, y]) => new THREE.Vector2(r + h, y)), 28), uv = fold.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * T * 12, uv.getY(i) * 0.038);
    const lie = (g, m, name) => { const t = add(new THREE.Mesh(g, m), s * Math.cos(a) * R, Math.sin(a) * R, 0, name); t.scale.z = 1.10; t.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(s * Math.cos(a), Math.sin(a), 0), new THREE.Vector3(s * Math.sin(a), -Math.cos(a), 0), new THREE.Vector3(0, 0, -s))); };
    lie(fold, rimMat, 'wheelJointFold'); lie(new THREE.TorusGeometry(r + 0.0001, 0.00036, 5, 28).rotateX(Math.PI / 2), DM.seam(), 'wheelJoint');
  }
  // the airbag cover's outline and height
  const po = fillet([[-0.0400, 0.0568], [0.0400, 0.0568], [0.0700, 0.0505], [0.0830, 0.0330], [0.0843, -0.0100], [0.0835, -0.0500], [0.0610, -0.0915], [-0.0610, -0.0915], [-0.0835, -0.0500], [-0.0843, -0.0100], [-0.0830, 0.0330], [-0.0700, 0.0505]], [0.09, 0.09, 0.018, 0.022, 0.08, 0.016, 0.012, 0.012, 0.016, 0.08, 0.022, 0.018], 7), sides = sdf([po]);
  const brow = (x) => 0.0458 - 1.9 * x * x - 190 * x ** 4, least = (a, b, e) => (a + b - Math.hypot(a - b, e)) / 2, sill = -0.0550;      // above the brow it falls back steeply to the arch, below the sill in a flat bevel to the loop (5490)
  const zp = (x, y) => { const a = Math.abs(x), front = 0.0168 - 0.0030 * (x / 0.084) ** 2 - 0.0012 * ((y + 0.010) / 0.050) ** 2, d = Math.min(0.010, Math.max(0, sides(x, y))), up = 0.0150 - lerp(2.9, 1.6, ss(0.040, 0.074, a)) * (y - brow(x)), dn = 0.0152 - 0.95 * (sill - y); return least(least(front, up, 0.0080), dn, 0.0016) - (0.0030 + 0.0040 * ss(-0.055, -0.045, y) * ss(0.034, 0.024, y)) * (1 - d / 0.010) ** 2; };      // its edge stands about 4 mm above the carrier all round
  // carrier: arch, spokes and loop in one piece. Its height: the spokes' level, rising outward by 18 %; the loop's climb; both rounded off toward the edge, by `drop` over a width `over`
  const table = (P) => { const m = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); return (v) => { let i = 1; while (i < P.length - 1 && P[i][0] < v) i++; const [a, p] = P[i - 1], [b, q] = P[i], h = b - a, t = Math.min(1, Math.max(0, (v - a) / h)), u = 1 - t; return u * u * (1 + 2 * t) * p + t * t * (3 - 2 * t) * q + h * t * u * (u * m[i - 1] - t * m[i]); }; };
  const spoke = (a) => 0.0125 - 0.183 * (0.158 - Math.min(0.158, Math.max(0.084, a))), climb = table([[-0.177, 0.0162], [-0.170, 0.0156], [-0.163, 0.0140], [-0.154, 0.0090], [-0.1465, 0.0040], [-0.134, -0.0035], [-0.122, -0.0112], [-0.110, -0.0178], [-0.100, -0.0225], [-0.088, -0.0290], [-0.070, -0.0335], [-0.050, -0.0345]]);
  const half = [[0.0375, 0.0608], [0.0720, 0.0555], [0.0890, 0.0420], [0.0950, 0.0265], [0.1080, 0.0238], [0.1460, 0.0222], [0.1720, 0.0205], [0.1720, -0.0470], [0.1467, -0.0490], [0.1180, -0.0495], [0.0900, -0.0740], [0.0783, -0.0960], [0.0772, -0.1130], [0.0748, -0.1400], [0.0560, -0.1630], [0.0300, -0.1725], [0, -0.1762]];
  const outline = fillet([...half, ...half.slice(0, -1).map(([x, y]) => [-x, y]).reverse()], Array.from({ length: 33 }, (_, i) => [0.090, 0.040, 0.022, 0.012, 0.02, 0, 0, 0, 0, 0.012, 0.030, 0.030, 0.08, 0.020, 0.030, 0.10, 0.20][i < 17 ? i : 32 - i]), 6), rim2 = sdf([outline]);
  const roundOff = (a, y) => { if (y > 0) { const p = ss(0.088, 0.106, a), q = ss(0.106, 0.142, a); return [lerp(lerp(0.0400 * ss(0.0165, 0.0340, y), 0.0100, p), 0.0040, q), lerp(lerp(0.0165, 0.0090, p), 0.0060, q), 1.2 + 0.8 * p]; } const l = ss(-0.140, -0.166, y); return [lerp(0.0032, 0.0008, l), lerp(0.0060, 0.0040, l), 2]; };
  // (the band over the key fields runs on level to the cover; only above it does the shoulder fall back)
  const legs = (a, y) => 0.0095 * (Math.min(0.036, Math.max(0, a - 0.046)) / 0.032) ** 2 * ss(-0.168, -0.138, y);      // the loop's legs fall away outward
  const zc = (x, y) => { const a = Math.abs(x), [drop, over, e] = roundOff(a, y), d = Math.max(0, rim2(x, y)); return lerp(spoke(a), climb(y) - legs(a, y), ss(-0.046, -0.086, y)) - (d < over ? drop * (1 - d / over) ** e : 0); };
  const lip = fillet([[-0.0515, -0.0995], [0.0515, -0.0995], [0.0522, -0.1330], [0.0440, -0.1560], [0.0230, -0.1612], [0, -0.1622], [-0.0230, -0.1612], [-0.0440, -0.1560], [-0.0522, -0.1330]], [0.0095, 0.0095, 0.060, 0.009, 0.100, 0.240, 0.100, 0.009, 0.060], 6), inn = fillet([[-0.0370, -0.1200], [0.0370, -0.1200], [0.0388, -0.1370], [0.0372, -0.1520], [0.0190, -0.1546], [0, -0.1555], [-0.0190, -0.1546], [-0.0372, -0.1520], [-0.0388, -0.1370]], [0.0070, 0.0070, 0.060, 0.0040, 0.180, 0.180, 0.180, 0.0040, 0.060], 6);
  const field = fillet([[0.0800, 0.0146], [0.1290, 0.0140], [0.1405, 0.0098], [0.1480, 0], [0.1486, -0.0275], [0.1428, -0.0370], [0.1320, -0.0420], [0.0800, -0.0425]], [0, 0.006, 0.006, 0.006, 0.006, 0.006, 0.006, 0], 4), fields = [field, field.map(([x, y]) => [-x, y]).reverse()];
  add(new THREE.Mesh(toFront(relief(outline, [lip, ...fields], zc, { cell: 0.0125, roll: 0.0018, skirt: (x, y) => zc(x, y) - 0.009, holeSkirt: (x, y) => zc(x, y) - 0.010, k: 4, step: 0.008, fine: (x, y) => rim2(x, y) < roundOff(Math.abs(x), y)[1] + 0.006 })), wheelMat.carrier()), 0, 0, 0, 'wheelCarrier');
  { // where the loop's foot lies on the rim, the leather runs in under it: beside the edge it dips, a narrow dark hollow all round (5490)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > -0.100 || z < 0) continue; const m = zc(x, y) - 0.0022 + 1.3 * Math.max(0, 0.0016 - rim2(x, y)); if (z > m) p.setZ(i, Math.max(-0.004, m)); }
    rim.computeVertexNormals(); const n = rim.attributes.normal, C = 161; for (let j = 0; j <= 20; j++) { const a = j * C, b = a + C - 1, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } for (let i = 0; i < C; i++) { const a = i, b = 20 * C + i, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }      // (no seam in the light where the ring closes)
    add(new THREE.Mesh(rim, rimMat), 0, 0, 0, 'wheelRim');
  }
  { // the leather runs from the rim onto both spokes in one soft hollow, as if a ball had been rolled along between the two, and ends in a curved seam on the carrier; its edges are folded round the spoke (7664, 5490) ...
    const zs = (x, y) => zc(x, Math.min(0.0205, Math.max(-0.0462, y)));      // the spoke's own level, also above and below it, where the leather runs round its edges
    const curve = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'); return (t) => { const p = c.getPointAt(Math.min(1, Math.max(0, t))); return [p.x, p.y]; }; };
    const hollow = (x, y, k) => { const a = Math.atan2(y, Math.abs(x)), t = tube(a), q = R - Math.hypot(x, y), ro = 0.0012 + 0.0150 * k, h = (zs(x, y) + 0.0008) / 1.10 + ro, dx = Math.sqrt((t + ro) ** 2 - h * h), qt = dx * t / (t + ro); return q >= dx ? 1.10 * (h - ro) : q >= qt ? 1.10 * (h - Math.sqrt(Math.max(0, ro * ro - (dx - q) ** 2))) - 0.0003 * ss(qt + 0.0030, qt, q) : 1.10 * Math.sqrt(t * t - q * q) - 0.0003 - 0.10 * (qt - q); };      // a hair below the rim's skin where it goes under
    const level = (x, y) => zs(x, y) + 0.0008;                   // at its edges the leather lies flat on the spoke and runs straight in under the rim's skin, so no ledge stands out beside the grip
    // outer edges at the top and the bottom of the spoke: along the carrier, round the inner corner, in under the rim's skin
    const top = curve([[0.1290, 0.0238], [0.1385, 0.0238], [0.1455, 0.0256], [0.1508, 0.0300], [0.1548, 0.0368], [0.1574, 0.0440], [0.1590, 0.0525]]), low = curve([[0.1400, -0.0500], [0.1440, -0.0508], [0.1472, -0.0540], [0.1485, -0.0600], [0.1485, -0.0660], [0.1477, -0.0725], [0.1462, -0.0790]]);
    const edge = (c, s, r0) => (u) => { const p = c(u), a = c(u - 0.01), b = c(u + 0.01), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * s, (b[0] - a[0]) / l * s], r = lerp(r0, 0.0010, ss(0.55, 0.95, u)); return { p: [p[0] - n[0] * r, p[1] - n[1] * r], n, r }; }, E0 = edge(top, 1, 0.0024), E1 = edge(low, -1, 0.0022);
    const A = curve([E0(0).p, [0.1420, 0.0208], [0.1500, 0.0178], [0.1555, 0.0112], [0.1577, 0.0020], [0.1580, -0.0120], [0.1572, -0.0290], [0.1535, -0.0410], [0.1470, -0.0468], E1(0).p]), B0 = E0(1).p, B1 = E1(1).p, a0 = Math.atan2(B0[1], B0[0]), a1 = Math.atan2(B1[1], B1[0]), rB = (t) => lerp(Math.hypot(...B0), Math.hypot(...B1), t) + 0.0016 * Math.sin(Math.PI * t), B = (t) => { const a = lerp(a0, a1, t); return [Math.cos(a) * rB(t), Math.sin(a) * rB(t)]; };
    const at = (t, u) => { const a = A(t), b = B(t), c = E0(u).p, d = E1(u).p, A0 = E0(0).p, A1 = E1(0).p; return [0, 1].map((k) => (1 - u) * a[k] + u * b[k] + (1 - t) * c[k] + t * d[k] - ((1 - t) * ((1 - u) * A0[k] + u * B0[k]) + t * ((1 - u) * A1[k] + u * B1[k]))); }, soft = (t) => ss(0, 0.24, t) * ss(1, 0.76, t);
    const U = [0, 0.12, 0.24, 0.36, 0.47, 0.57, 0.66, 0.75, 0.84, 0.92, 1], T1 = [0, 0.02, 0.05, 0.09, 0.14, 0.20, 0.28, 0.36, 0.45, 0.54, 0.63, 0.72, 0.80, 0.86, 0.91, 0.95, 0.98, 1], tilt = [[1, 0.0100], [1, 0], [0.866, 0], [0.5, 0]];
    const line = (t) => { const o = U.map((u) => { const [x, y] = at(t, u); return [x, y, lerp(level(x, y), hollow(x, y, soft(t)), ss(0, 0.10, t) * ss(1, 0.90, t))]; }), [p, q] = o, l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return [[p[0] - n[0] * 0.0009, p[1] - n[1] * 0.0009, p[2] - 0.0030], [p[0] - n[0] * 0.0006, p[1] - n[1] * 0.0006, p[2] - 0.0004], ...o]; };
    const fold = (e, t) => { const o = line(t); return tilt.map(([s, d]) => o.map((p, j) => { const { n, r } = e(j < 2 ? 0 : U[j - 2]); return [p[0] + n[0] * r * s, p[1] + n[1] * r * s, p[2] - r * (1 - Math.sqrt(1 - s * s)) - d]; })); }, web = [...fold(E0, 0), ...T1.map(line), ...fold(E1, 1).reverse()], flip = (L) => L.map((r) => r.map(([x, y, z]) => [-x, y, z]));
    for (const W of [web, flip(web)]) { const g = skin(W, [0, 0, 1]), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - p.getZ(i)) * 12, (p.getY(i) + p.getZ(i)) * 12); add(new THREE.Mesh(g, rimMat), 0, 0, 0, 'wheelSpokeLeather');
      add(new THREE.Mesh(skin(W.slice(5, -5).map((r) => { const [p, q] = [r[1], r[2]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [0.0002, 0.0014].map((d) => { const x = p[0] - (q[0] - p[0]) / l * d, y = p[1] - (q[1] - p[1]) / l * d; return [x, y, zs(x, y) + 0.0002]; }); }), [0, 0, 1]), DM.seam()), 0, 0, 0, 'wheelSpokeSeam').castShadow = false; }
    // ... and the lacing follows the edge: two rows of open meshes 9 mm long along one thread, on the innermost side of the grip (5490)
    const grip = (t, q) => { const k = tube(t) + 0.0006, r = R - k * Math.cos(q); return [Math.cos(t) * r, Math.sin(t) * r, k * 1.10 * Math.sin(q) + 0.0002]; };
    const reach = (e) => { let u = 1; while (u > 0.1) { const { p, n, r } = e(u), x = p[0] + n[0] * r, y = p[1] + n[1] * r; if (Math.hypot(x, y) < R - tube(Math.atan2(y, x)) - 0.0002) return [u, Math.atan2(y, x)]; u -= 0.01; } return [u, 0]; }, [uT, aT] = reach(E0), [uL, aL] = reach(E1);      // how far the edge runs free of the grip
    const along = (e, last) => Array.from({ length: 9 }, (_, i) => lerp(0.04, last, i / 8)).map((u) => { const { p, n, r } = e(u), z = level(p[0], p[1]) - r, w = Math.max(r, 0.0022); return [0.75, 1.95].map((t) => { const k = (w + 0.0004) / Math.cos(0.60); return [p[0] + n[0] * (k * Math.sin(t) + r - w), p[1] + n[1] * (k * Math.sin(t) + r - w), z + r - w + k * Math.cos(t)]; }); }), up = along(E0, uT), dn = along(E1, uL);
    const arc = (a, b) => Array.from({ length: Math.round((b - a) * 22) + 1 }, (_, i) => { const t = lerp(a, b, i / Math.round((b - a) * 22)); return [grip(t, 0.36), grip(t, -0.06)]; }), below = [...arc(-1.125, aL - 0.030), ...dn.slice().reverse()];
    for (const rows of [[...up, ...arc(aT + 0.030, Math.PI - aT - 0.030), ...flip(up).reverse()], below, flip(below)]) add(new THREE.Mesh(threadRibbon(rows, (q) => [-q[0], -q[1], 0.1], 0.0045, true), wheelMat.lace()), 0, 0, 0, 'wheelStitch').castShadow = false;
  }
  { // brushed lip lining the loop, sloping down to its opening; its outer edge goes down into the joint, nothing shows through there
    const ds = [[0.03, -0.0070], [0.045, -0.0016], [0.07, -0.0004], [0.12, -0.0002], [0.30, -0.0026], [0.60, -0.0068], [0.94, -0.0118], [1.0, -0.0134], [1.03, -0.0270]], L = [...lip, lip[0]], I = [...inn, inn[0]];
    const g = skin(L.map(([x, y], i) => ds.map(([k, z]) => { const X = lerp(x, I[i][0], k), Y = lerp(y, I[i][1], k); return [X, Y, zc(X, Y) + z]; })), (q) => [-q[0], -0.133 - q[1], 0.05]), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) * 2, (p.getY(i) + p.getZ(i)) * 8);      // brushed straight across (5490)
    add(new THREE.Mesh(g, wheelMat.lip()), 0, 0, 0, 'wheelLoopLip');
  }
  // airbag cover: pebbled, gently domed, breaking back above a crisp crease that runs across under its top
  const pad = toFront(relief(po, [], zp, { cell: 0.0115, roll: 0.0034, skirt: (x, y) => zp(x, y) - 0.0150, k: 3, fine: (x, y) => y > brow(x) - 0.012 || Math.abs(y - sill) < 0.007 || sides(x, y) < 0.012 })); grainUV(pad, 0.62); { const uv = pad.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.62); }      // its grain runs across, twice as long as high (5490, 7664)
  const keys = w.userData.keys = { horn: add(new THREE.Mesh(pad, wheelMat.pad()), 0, 0, 0, 'airbagPad') };      // the cover is the horn
  { // the badge: 59 mm over its chrome rim (5490), raised silver letters on the blue
    const oy = -0.0102, oz = zp(0, oy) + 0.0010, a = 0.0260, b = a * OVAL, field = new THREE.Mesh(new THREE.CircleGeometry(a, 64), fordOvalMat(false)); add(field, 0, oy, oz + 0.0008, 'wheelOval'); field.scale.set(1, OVAL, 1);
    add(new THREE.Mesh(fordLetters((x, y, h) => [x * a, y * a, h], { height: 0.0007, back: 0.0003 }), TM.badgeSilver()), 0, oy, oz + 0.0008, 'wheelOvalScript');
    const rim = [[0, 0.0004], [0.10, 0.0017], [0.30, 0.0025], [0.55, 0.0027], [0.80, 0.0020], [0.95, 0.0006], [1, -0.0022]]; add(new THREE.Mesh(skin(Array.from({ length: 73 }, (_, i) => { const q = (i / 72) * Math.PI * 2; return rim.map(([k, z]) => [Math.cos(q) * lerp(a - 0.0002, 0.0296, k), Math.sin(q) * lerp(b - 0.0002, 0.0127, k), z]); }), [0, 0, 1]), TM.chrome()), 0, oy, oz, 'wheelOvalRim'); }
  add(labelMesh(label('airbag', 220, 120, (c) => { c.strokeStyle = c.fillStyle = 'rgba(8,8,9,0.85)'; c.font = '600 30px Arial'; c.letterSpacing = '4px'; c.fillText('AIRBAG', 110, 30); c.lineWidth = 5; c.beginPath(); c.arc(110, 74, 20, 0.3, 2.84); c.stroke(); c.beginPath(); c.arc(110, 92, 6, 0, 7); c.stroke(); }, false), 0.0300, 0.0164), 0, -0.0400, zp(0, -0.0400) + 0.0006, 'airbagText');
  // key fields: let into the carrier, their inner ends run in under the cover; they lie in its slope, outer end nearer to the driver
  const kx = 0.805, ky = 0.761;
  for (const s of [-1, 1]) {
    const G = new THREE.Group(); G.position.set(s * 0.1180, -0.0125, spoke(0.1180) - 0.0028); G.rotation.y = -s * 0.181; w.add(G);
    const mir = (P2) => (s > 0 ? P2 : P2.map(([x, y]) => [-x, y]).reverse()).map(([x, y]) => [x * kx, y * ky]), plate = (P2, z, d, b, m, name) => add(slab(shapeFrom(mir(P2)), d, b, m, 2), 0, 0, z, name, G);
    plate([[-0.0490, 0.0390], [0.0150, 0.0382], [0.0295, 0.0325], [0.0390, 0.0185], [0.0396, -0.0205], [0.0320, -0.0330], [0.0180, -0.0400], [-0.0490, -0.0405]], 0.0012, 0.006, 0.0016, DM.piano(), 'wheelPod');
    const cap = (P2, id, w0, h0, W, H) => { keys['w_' + id] = plate(fillet(P2, 0.0014, 3), 0.0030, 0.004, 0.0006, DM.key(), id + 'Cap'); let x = 0, y = 0; for (const q of P2) { x += q[0] / P2.length; y += q[1] / P2.length; } add(labelMesh(label('w_' + id, W, H, ICON[id]), w0 * 0.80, h0 * 0.80), s * x * kx, y * ky, 0.0034, id + 'Icon', G); };
    const q = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], T2 = -0.0072, Lb = -0.0142;
    // inner column, middle stack, outer column (cut corner), then the bright line and three keys under it
    if (s > 0) cap(q(-0.0385, -0.0146, T2, 0.0310), 'back', 0.0210, 0.0184, 128, 112);
    else { cap(q(-0.0385, -0.0146, T2 + 0.0209, 0.0310), 'gap', 0.0130, 0.0130, 104, 104); cap(q(-0.0385, -0.0146, T2, T2 + 0.0199), 'lane', 0.0130, 0.0130, 104, 104); }
    [['up', 'setp'], ['ok', 'xo'], ['down', 'setm']].forEach((id, i) => { const y1 = 0.0318 - i * 0.0130; cap(q(-0.0134, 0.0104, y1 - 0.0120, y1), id[s > 0 ? 0 : 1], s > 0 ? 0.0100 : 0.0145, 0.0075, s > 0 ? 80 : 116, 60); });
    cap([[0.0116, T2], [0.0360, T2], [0.0357, 0.0150], [0.0275, 0.0278], [0.0180, 0.0325], [0.0116, 0.0328]], s > 0 ? 'menu' : 'acc', s > 0 ? 0.0225 : 0.0165, s > 0 ? 0.0175 : 0.0165, s > 0 ? 144 : 128, s > 0 ? 112 : 128);
    plate(q(-0.0390, 0.0362, -0.0130, -0.0090), 0.0036, 0.004, 0.0009, DM.silver(), 'wheelPodLine');
    const lo = s > 0 ? ['phone', 'prev', 'next'] : ['voice', 'volp', 'volm']; cap(q(-0.0385, -0.0146, -0.0362, Lb), lo[0], 0.0140, 0.0110, 112, 88); cap(q(-0.0134, 0.0104, -0.0362, Lb), lo[1], 0.0140, 0.0110, 112, 88); cap([[0.0116, -0.0362], [0.0190, -0.0355], [0.0295, -0.0290], [0.0352, -0.0200], [0.0356, Lb], [0.0116, Lb]], lo[2], 0.0130, 0.0100, 104, 80);
  }
  return w;
}

/**
 * Column shroud, shifter and turn stalk, added to `gs` (seat frame, dx ahead of the world's) at the wheel pivot (x, y, z) tilted by
 * `tilt`. Column frame: x right, y up across the column, z toward the driver. Fills controls.shifter and controls.turnStalk.
 */
export function buildColumn(gs, { x, y, z, tilt }, controls, dx = 0) {
  const f = new THREE.Group(), s = Math.sin(tilt), c = Math.cos(tilt); f.name = 'steeringColumn'; f.position.set(x, y, z);
  f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, c, 0), new THREE.Vector3(-c, s, 0))); gs.add(f);
  const add = (m, parent, name, px = 0, py = 0, pz = 0) => { m.name = name; m.castShadow = m.receiveShadow = true; m.position.set(px, py, pz); parent.add(m); return m; };
  /** a point of the photos (world) in the column's frame */
  const at = (wx, wy, wz) => { const a = wx - dx - x, b = wy - y; return [wz - z, a * s + b * c, -a * c + b * s]; };
  const E = 0.62, side = (u, hw, up, dn) => { const S = Math.min(1, Math.abs(u) / (u > 0 ? up : dn)) ** (1 / E); return hw * Math.sqrt(Math.max(0, 1 - S * S)) ** E; };
  const sec = (zz, hw, up, dn) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); return [Math.sign(C) * Math.abs(C) ** E * hw, Math.sign(S) * Math.abs(S) ** E * (S > 0 ? up : dn), zz]; }), rad = (p) => [p[0], p[1], 0];
  add(new THREE.Mesh(skin([sec(0.0100, 0.045, 0.043, 0.047), sec(-0.026, 0.050, 0.044, 0.052)], rad), DM.dull()), f, 'columnGaiter');
  // front shroud behind the wheel, then a joint, then the wide rear shroud that runs into the dash
  add(new THREE.Mesh(skin([[-0.0225, 0.0560, 0.0450, 0.0600], [-0.0240, 0.0620, 0.0500, 0.0680], [-0.0300, 0.0655, 0.0525, 0.0730], [-0.0600, 0.0715, 0.0555, 0.0880], [-0.0960, 0.0775, 0.0575, 0.0985], [-0.0990, 0.0765, 0.0565, 0.0975]].map((r) => sec(...r)), rad), DM.satin()), f, 'columnShroud');
  add(new THREE.Mesh(skin([[0.0620, -0.0243], [0.044, -0.0225]].map(([hw, zz]) => sec(zz, hw, hw * 0.80, hw * 1.02)), [0, 0, 1]), DM.satin()), f, 'columnFace');
  add(new THREE.Mesh(skin([sec(-0.0970, 0.0755, 0.0555, 0.0960), sec(-0.1012, 0.0760, 0.0560, 0.0970), sec(-0.1050, 0.0838, 0.0604, 0.1048)], rad), DM.seam()), f, 'columnJoint');
  const Z = (zz) => { const P = [[-0.1010, 0.0790, 0.0585, 0.1010], [-0.1030, 0.0825, 0.0600, 0.1040], [-0.1080, 0.0850, 0.0605, 0.1055], [-0.1300, 0.0880, 0.0600, 0.1060], [-0.2300, 0.0890, 0.0560, 0.1040], [-0.3100, 0.0880, 0.0500, 0.1000]]; let i = 1; while (i < P.length - 1 && P[i][0] > zz) i++; const t = Math.min(1, Math.max(0, (P[i - 1][0] - zz) / (P[i - 1][0] - P[i][0]))); return P[i].slice(1).map((v, k) => lerp(P[i - 1][k + 1], v, t)); };
  // the shifter's recess in its right flank: outline traced from 7875 and 5488 (points [z, up])
  const RO = [[3.3900, 1.4485], [3.4120, 1.4475], [3.4430, 1.4335], [3.4670, 1.4060], [3.4715, 1.3680], [3.4630, 1.3320], [3.4450, 1.3120], [3.4270, 1.3075], [3.3990, 1.3200], [3.3795, 1.3450], [3.3790, 1.3750], [3.3860, 1.4140]].map(([a, b]) => at(a, b, 0)).map((p) => [p[2], p[1]]), RC = (() => { const q = new THREE.CatmullRomCurve3(RO.map(([a, b]) => new THREE.Vector3(a, b, 0)), true, 'centripetal').getSpacedPoints(64); return q.slice(0, -1).map((v) => [v.x, v.y]); })(), inside = sdf([RC]);
  const DEEP = 0.0215, flank = (zz, u) => side(u, ...Z(zz));
  {
    const rows = [], zs = [-0.1010, -0.1020, -0.1035, -0.1055]; for (let q = -0.108; q > -0.236; q -= 0.0042) zs.push(q); zs.push(-0.250, -0.280, -0.310);
    for (const zz of zs) { const [hw, up, dn] = Z(zz), row = []; for (let i = 0; i <= 36; i++) { const u = lerp(-0.088, 0.0535, i / 36), k = Math.min(1, Math.max(-1, u / (u > 0 ? 0.0605 : 0.1060))), v = k * (u > 0 ? up : dn), d = DEEP * ss(-0.0005, 0.0060, inside(zz, v)); row.push([side(v, hw, up, dn) - d, v, zz]); } for (let i = 1; i < 26; i++) { const a = lerp(1.17, Math.PI * 2 - 1.02, i / 26), C = Math.cos(a), S = Math.sin(a); row.push([Math.sign(C) * Math.abs(C) ** E * hw, Math.sign(S) * Math.abs(S) ** E * (S > 0 ? up : dn), zz]); } row.push([...row[0]]); rows.push(row); }
    add(new THREE.Mesh(skin(rows, rad), DM.satin()), f, 'columnShroud');
    // bezel in two steps round the recess
    const n = RC.length, ds = [[-0.0042, -0.0006], [-0.0036, 0.0012], [-0.0016, 0.0020], [0.0004, 0.0014], [0.0010, -0.0004], [0.0028, -0.0008], [0.0040, -0.0020], [0.0050, -0.0110], [0.0062, -0.0175], [0.0085, -0.0207], [0.0125, -0.0212]], ring = RC.map((p, i) => { const a = RC[(i - 1 + n) % n], b = RC[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, sg = inside(p[0] + nx * 0.002, p[1] + ny * 0.002) > 0 ? 1 : -1; return ds.map(([d, h]) => { const zz = p[0] + nx * d * sg, u = p[1] + ny * d * sg; return [flank(zz, u) + h, u, zz]; }); }); ring.push(ring[0]);
    add(new THREE.Mesh(skin(ring, [1, 0, 0]), DM.frame()), f, 'bootBezel');
  }
  const sh = new THREE.Group(); sh.name = 'shifter'; f.add(sh); controls.shifter = sh;
  const V = (p) => new THREE.Vector3(...p), collar = at(3.4300, 1.3880, -0.3555);
  { // leather boot (7875, 5488): fullest a third of the way up, tucked in under itself at the foot, soft folds running up to the collar
    const foot = at(3.4270, 1.3300, -0.3720), n = 40, rowsB = [[0.0110, 0.0040, -0.44, -0.0060], [0.0185, 0.0105, -0.36, -0.0035], [0.0218, 0.0145, -0.24, -0.0012], [0.0232, 0.0166, -0.08, 0], [0.0228, 0.0170, 0.10, 0], [0.0210, 0.0160, 0.30, 0], [0.0184, 0.0146, 0.50, 0], [0.0156, 0.0131, 0.70, 0], [0.0133, 0.0119, 0.88, 0], [0.0120, 0.0113, 1.0, 0]].map(([a, b, t, dx]) => Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Math.PI * 2, f = Math.max(0, 1 - Math.abs(t - 0.15) / 0.8), k = 1 + f * (0.045 * Math.cos(q * 5 + 0.6 + t * 1.6) + 0.030 * Math.sin(q * 3 - t)); return [lerp(foot[0] + 0.004, collar[0], t) + dx + Math.sin(q) * b * k, lerp(foot[1], collar[1] - 0.006, t), lerp(foot[2], collar[2], t) + Math.cos(q) * a * k]; }));
    const mid = (p) => { const t = (p[1] - foot[1]) / (collar[1] - 0.006 - foot[1]); return [p[0] - lerp(foot[0] + 0.004, collar[0], t), 0, p[2] - lerp(foot[2], collar[2], t)]; };
    add(new THREE.Mesh(skin(rowsB, mid), DM.key()), f, 'shiftBoot');
    const ring = add(new THREE.Mesh(turned([[0.0080, -0.0052], [0.0119, -0.0050], [0.0124, -0.0034], [0.0122, -0.0008], [0.0112, 0.0006], [0.0080, 0.0008]], 32), DM.silver()), f, 'bootCollar', ...collar); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.06, 1, 0.12).normalize());
  }
  // slim satin rod, bending into a soft-edged grip that thickens toward its end; chrome-ringed M button square to the grip, facing the passenger's side
  const GA = at(3.4275, 1.4720, -0.3400), GB = at(3.3955, 1.5340, -0.2400);
  { const rod = [collar, at(3.4275, 1.4250, -0.3515), at(3.4275, 1.4520, -0.3480), GA, V(GA).lerp(V(GB), 0.12).toArray()]; add(new THREE.Mesh(limb(rod, () => [0.0082, 0.0080], { seg: 16, sides: 16 }), DM.satin()), sh, 'shiftRod');
    const g0 = V(GA).lerp(V(GB), -0.02).toArray(); add(new THREE.Mesh(limb([g0, V(GA).lerp(V(GB), 0.33).toArray(), V(GA).lerp(V(GB), 0.66).toArray(), GB], (t) => { const k = ss(0.0, 0.10, t), q = ss(0.05, 0.95, t); return [lerp(0.0084, lerp(0.0130, 0.0172, q), k), lerp(0.0082, lerp(0.0116, 0.0158, q), k)]; }, { seg: 26, sides: 28, e: 0.72 }), DM.satin()), sh, 'shiftGrip');
    const D = V(GB).sub(V(GA)).normalize(), H = new THREE.Group(); H.position.copy(V(GB)); H.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), D); sh.add(H);
    const j = add(new THREE.Mesh(new THREE.TorusGeometry(0.0134, 0.00045, 5, 32), DM.seam()), sh, 'shiftJoint'); j.position.copy(V(GA).lerp(V(GB), 0.16)); j.quaternion.copy(H.quaternion); j.scale.set(1.0, 0.94, 1);
    add(new THREE.Mesh(turned([[0.0150, -0.0040], [0.0176, -0.0034], [0.0182, 0.0004], [0.0178, 0.0040], [0.0164, 0.0058], [0.0142, 0.0060], [0.0136, 0.0042]], 40), TM.chromeDS()), H, 'shiftCap');
    add(new THREE.Mesh(turned([[0.0139, 0.0036], [0.0134, 0.0050], [0.0124, 0.0056], [0, 0.0058]], 36), DM.satin()), H, 'shiftButton'); add(labelMesh(label('mbtn', 60, 60, (k) => { k.font = '600 38px Arial'; k.fillText('M', 30, 32); }, false), 0.0088, 0.0088), H, 'shiftButtonM', 0, 0, 0.0061);
    // the + / - rocker in its long hexagon, on the side that faces the driver
    const nz = new THREE.Vector3(-0.10, 0.30, 1).addScaledVector(D, -new THREE.Vector3(-0.10, 0.30, 1).dot(D)).normalize(), nx = new THREE.Vector3().crossVectors(D, nz), T = new THREE.Group(); T.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(nx, D, nz)); T.position.copy(V(GA)).lerp(V(GB), 0.50).addScaledVector(nz, 0.0128); sh.add(T);
    const hex = (k) => shapeFrom(fillet([[-0.0062, -0.0160], [0.0062, -0.0160], [0.0086, 0], [0.0062, 0.0160], [-0.0062, 0.0160], [-0.0086, 0]].map(([a, b]) => [a * k, b * (1 - (1 - k) * 0.5)]), 0.0016, 3));
    add(slab(hex(1.18), 0.006, 0.0010, DM.piano(), 2), T, 'gearRockerWell', 0, 0, 0.0006); add(slab(hex(1), 0.006, 0.0012, DM.key(), 2), T, 'gearRocker', 0, 0, 0.0022); add(labelMesh(label('pm', 60, 130, (k) => { k.font = '600 40px Arial'; k.fillText('+', 30, 32); k.fillText('−', 30, 96); }), 0.0092, 0.0199), T, 'gearRockerIcon', 0, 0, 0.0026); }
  // turn / high-beam / wiper stalk: an elbow out of the column, then a straight thick barrel; the outer third turns, its end is flat and matt (5490, 7664)
  const ts = new THREE.Group(); ts.name = 'turnStalk'; f.add(ts); controls.turnStalk = ts;
  {
    const A = V(at(3.3655, 1.4585, -0.5930)), B = V(at(3.3350, 1.4770, -0.6600)), D = B.clone().sub(A).normalize(), L = A.distanceTo(B);
    add(new THREE.Mesh(limb([at(3.4080, 1.3950, -0.4920), at(3.3980, 1.4220, -0.5200), at(3.3850, 1.4430, -0.5520), A.toArray(), A.clone().addScaledVector(D, 0.012).toArray()], (t) => { const k = ss(0.15, 0.85, t); return [lerp(0.0112, 0.0150, k), lerp(0.0098, 0.0148, k)]; }, { seg: 20, sides: 22 }), DM.satin()), ts, 'stalkBody');
    const H = new THREE.Group(); H.position.copy(A); const zz = D, xx = new THREE.Vector3(0, 0, 1).addScaledVector(D, -D.z).normalize(), yy = new THREE.Vector3().crossVectors(zz, xx); H.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz)); ts.add(H);        // H: z along the barrel, x toward the driver
    add(new THREE.Mesh(turned([[0.0149, 0.004], [0.0150, 0.0250], [0.0146, 0.0256], [0.0146, 0.0264], [0.0151, 0.0270], [0.0152, 0.0345], [0.0148, 0.0350], [0.0148, 0.0356], [0.0154, 0.0362], [0.0157, L - 0.006], [0.0152, L - 0.0020], [0.0142, L], [0.0136, L + 0.0002], [0.0134, L - 0.0006], [0.0130, L - 0.0006], [0.0128, L + 0.0002], [0, L + 0.0003]], 40), DM.satin()), H, 'stalkEnd');
    for (const q of [0.95, 0.42, -0.42, -0.95, 1.6, -1.6, 2.4, -2.4]) { const r = add(new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0024, L - 0.048), DM.satin()), H, 'stalkRib', Math.cos(q) * 0.0157, Math.sin(q) * 0.0157, (L + 0.0320) / 2); r.rotation.z = q; }
    // printed on it: high beam and turn arrows on the fixed part, the wiper scale on the ring, washer symbols
    const l = label('stalk', 360, 330, ICON.stalk), a0 = -1.05, a1 = 0.95, z0 = 0.0080, z1 = 0.0560, r = 0.0158, rowsL = Array.from({ length: 13 }, (_, i) => { const q = lerp(a0, a1, i / 12); return [z0, z1].map((e) => [Math.cos(q) * r, Math.sin(q) * r, e]); }), geo = skin(rowsL, rad), uv = geo.attributes.uv; for (let i = 0; i <= 12; i++) for (let j = 0; j < 2; j++) uv.setXY(i * 2 + j, lerp(l.u1, l.u0, j), lerp(l.v0, l.v1, i / 12)); add(new THREE.Mesh(geo, l.m), H, 'stalkPrint').castShadow = false;
  }
  return f;
}
