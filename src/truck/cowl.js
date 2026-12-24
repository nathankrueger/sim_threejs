// Cowl: the moulded matte panel between the hood's bowed rear edge and the glass: deep louvred air slots with raised rims, the two ramps in which the hood's long
// grooves run out, washer nozzles, open pockets round the wiper pivots and a rounded lip along the glass; the glass's black foot, both wipers at rest and the
// short antenna. Measured on 2772 (camera solved with 1957 and 9575); heights from 1957.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { D, flow, hoodRear, hoodSkin } from './dims.js';
import { outdoors } from './mats.js';
import { sheet } from './hood.js';
import { fillet, relief, sdf, wrapOn, frameAt, lerp } from './sculpt.js';
import { sweep } from './body-cab.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, GAP = 0.0048, ZO = 0.8445;
/** Rear edge of the panel at half-width z (2772), never behind the glass's own foot. */
const foot = flow([[-0.15, 4.083], [0, 4.087], [0.15, 4.083], [0.30, 4.072], [0.47, 4.030], [0.60, 3.991], [0.70, 3.952], [0.80, 3.905], [0.92, 3.850]], 0.03);
// air slots: z, rear and front end (x)
const SLOTS = [[0.667, 3.987, 4.088], [0.611, 4.007, 4.103], [0.557, 4.022, 4.120], [0.503, 4.040, 4.126], [0.457, 4.053, 4.087], [0.412, 4.070, 4.100], [0.362, 4.080, 4.173], [0.305, 4.088, 4.181], [0.249, 4.096, 4.186], [0.194, 4.114, 4.192], [0.138, 4.136, 4.196], [0.088, 4.157, 4.199],
  [-0.034, 4.110, 4.201], [-0.083, 4.108, 4.204], [-0.135, 4.106, 4.201], [-0.190, 4.101, 4.193], [-0.243, 4.095, 4.188], [-0.292, 4.088, 4.180], [-0.343, 4.080, 4.172], [-0.400, 4.070, 4.100], [-0.457, 4.056, 4.090], [-0.560, 4.058, 4.112]];
const WELL = [[0.045, 4.120, 0.050, 0.040], [-0.665, 4.020, 0.105, 0.050]];        // wiper wells: z, x, half length, half width

export function buildCowl(root, wsPoint) {
  const W = (z) => wsPoint(0.5 + 0.5 * z / D.windshield.bw, 0)[0], xf = (z) => hoodRear(z) - GAP * Math.hypot(1, (hoodRear(z + 1e-3) - hoodRear(z - 1e-3)) / 2e-3), xr = (z) => Math.max(foot(Math.abs(z)), W(z) + 0.010 + 0.022 * ss(0.812, 0.838, Math.abs(z)));
  const add = (g, m, n, shadow = true) => { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = shadow; o.receiveShadow = true; root.add(o); return o; };
  const yF = (z) => hoodSkin(hoodRear(z) + 0.004, z, false) - 0.0012, groove = (z) => hoodSkin(hoodRear(z) + 0.004, z) - hoodSkin(hoodRear(z) + 0.004, z, false);
  const yR = (z) => { const a = Math.abs(z); return 1.511 + 0.010 * ss(0.48, 0.72, a) - 0.015 * ss(0.785, 0.843, a); };
  const dip = (x, z) => WELL.reduce((d, [wz, wx, lz, lx]) => d + 0.020 * (1 - ss(0.70, 1.0, (Math.abs((z - wz) / lz) ** 3 + Math.abs((x - wx) / lx) ** 3) ** (1 / 3))), 0);
  /**
   * The hood's grooves run on into the panel as a scoop: its floor sinks 1.7 cm deep toward the groove's outer side, then a steep wall climbs out of it to the
   * slots, a dark three-cornered face from the front (2772).
   */
  const scoop = (d, z) => { const a = Math.abs(z); if (a < 0.355 || a > 0.462) return 0; const g = Math.min(1, -at(z).g / 0.0082) * ss(0.362, 0.384, a), e = 0.0016, f = g * (0.0082 + 0.30 * Math.min(d, 0.030)), w = (0.046 + 0.185 * (a - 0.366) - d) * 0.62; return Math.max(0, 0.5 * (f + w - Math.sqrt((f - w) * (f - w) + e * e))); };
  // what depends on z alone (hood's edge, width, heights, groove) is asked for the same z dozens of times, once per row of the grid
  const lines = new Map(), at = (z) => { let q = lines.get(z); if (!q) { const x = xf(z); lines.set(z, q = { x, w: x - xr(z), a: yF(z), r: yR(z), g: groove(z) }); } return q; };
  const top = (d, z) => { const q = at(z), t = Math.min(1, Math.max(0, d / q.w)); return q.a + (q.r - q.a) * t - scoop(d, z) - dip(q.x - d, z); };

  // --------------------------------------------------------------- panel: s across (−z), t from the front edge (0) to the glass (T)
  const T = 0.145, wide = (z) => at(z).w, P = (s, t) => { const d = t / T * wide(-s); return [at(-s).x - d, top(d, -s), -s]; }, tOf = (z, x) => (at(z).x - x) / wide(z) * T, HW = 0.0165;
  const plastic = outdoors(new THREE.MeshStandardMaterial({ name: 'cowlPlastic', color: 0x2f2f2e, roughness: 0.86, side: THREE.DoubleSide }));
  const slots = SLOTS.map(([z, a, b]) => fillet([[-z - HW, tOf(z + HW, b)], [-z + HW, tOf(z - HW, b)], [-z + HW, tOf(z - HW, a)], [-z - HW, tOf(z + HW, a)]], 0.0045, 4)), inSlot = sdf(slots), side = Array.from({ length: 60 }, (_, i) => -ZO + 2 * ZO * i / 59);
  const near = (s, t) => { const z = -s, x = at(z).x - t / T * wide(z), a = Math.abs(z); return (at(z).g < -0.0004 && t < 0.125) || (a > 0.34 && a < 0.475 && t < 0.125) || WELL.some(([wz, wx, lz, lx]) => Math.abs(z - wz) < lz * 1.15 && Math.abs(x - wx) < lx * 1.15); };
  add(wrapOn(relief([...side.map((z) => [z, 0]), ...side.slice().reverse().map((z) => [z, T])], slots, (x, y) => 0.0026 * ss(0.011, 0.005, -inSlot(x, y)), { cell: 0.0145, k: 3, roll: 0.0030, skirt: (x, y) => (y < 0.004 ? -0.055 : -0.016), holeSkirt: -0.012, step: 0.012, fine: near }), P), plastic, 'cowlPanel');
  { // floors of the slots with their fine fins, drawn: from further away they melt into one even grey, never into dots
    const c = document.createElement('canvas'); c.width = 96; c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#060606'; g.fillRect(0, 0, 96, 4); for (let i = 0; i < 6; i++) { g.fillStyle = '#343433'; g.fillRect(i * 16 + 5, 0, 6, 4); g.fillStyle = '#4c4c4a'; g.fillRect(i * 16 + 5, 0, 2, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    const L = SLOTS.map(([z, a, b]) => { const q = [[z + HW, b], [z - HW, b], [z + HW, a], [z - HW, a]].map(([zz, x]) => { const s = -zz, y = tOf(zz, x), p = P(s, y), N = frameAt(P, s, y, 0.0015)[2]; return [p[0] - N.x * 0.0105, p[1] - N.y * 0.0105, p[2] - N.z * 0.0105]; }), f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); f.setIndex([0, 1, 2, 2, 1, 3]); f.computeVertexNormals(); return f; });
    add(mergeGeometries(L), outdoors(new THREE.MeshStandardMaterial({ name: 'cowlFins', map: t, roughness: 0.9, side: THREE.DoubleSide })), 'cowlSlotFloors', false);
  }
  // rounded lip along the glass
  root.add(sweep(121, (i) => { const z = lerp(-ZO + 0.004, ZO - 0.004, i / 120), k = Math.min(1, (ZO - Math.abs(z)) / 0.03 + 0.35); return [[xr(z) + 0.0075, top(wide(z) - 0.0075, z), z], [1, 0, 0], [0, k, 0]]; }, [[-0.0095, -0.008], [-0.0092, 0.0050], [-0.0070, 0.0105], [-0.0030, 0.0135], [0.0015, 0.0135], [0.0055, 0.0095], [0.0085, 0.0035], [0.0100, -0.004]], plastic, 'cowlLip'));

  // --------------------------------------------------------------- rubber seal under the shut line, on the panel's front edge
  const black = outdoors(new THREE.MeshStandardMaterial({ name: 'cowlSeal', color: 0x070708, roughness: 0.9, side: THREE.DoubleSide }));
  add(sheet(Array.from({ length: 141 }, (_, i) => { const z = -0.852 + 1.704 * i / 140, x = hoodRear(z), y = yF(z) + Math.min(0, groove(z)); return [[-0.006, -0.014], [-0.004, -0.0210], [0.003, -0.0225], [0.011, -0.0280], [0.018, -0.0355], [0.018, -0.062]].map(([d, dy]) => [x + d, y + dy, z]); }), true), black, 'cowlSeal', false);

  // --------------------------------------------------------------- foot of the glass: black, from the panel up over the windshield as far as the dash reaches behind it (2772)
  const n = [0.546, 0.838], vF = 0.045, glassAt = (z, v, off) => { const p = wsPoint(0.5 + 0.5 * z / (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v), v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2]]; };
  add(sheet(Array.from({ length: 81 }, (_, i) => { const q = -1 + 2 * i / 80, z = q * (D.windshield.bw - 0.001), a = xr(z) + 0.002, y = yR(z) - 0.010, b = W(z), k = (t) => { const f = glassAt(z, 0, 0.002); return [a + (f[0] - a) * t, y + (f[1] - y) * t - 0.012 * t * (1 - t) * Math.min(1, (a - b) / 0.10), z]; }, zv = (v) => q * (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v - 0.001); return [k(0), k(0.25), k(0.5), k(0.75), k(0.93), glassAt(zv(0.004), 0.004, 0.0020), glassAt(zv(0.014), 0.014, 0.0017), glassAt(zv(0.030), 0.030, 0.0014), glassAt(zv(vF), vF, 0.0012)]; }), true),
    outdoors(new THREE.MeshStandardMaterial({ name: 'cowlGlassFoot', color: 0x050506, roughness: 0.16, side: THREE.DoubleSide })), 'cowlGlassFoot', false);

  // its dull inner side, seen over the dash from the seats, and a wall down from it: nothing shines through under the glass
  add(sheet(Array.from({ length: 41 }, (_, i) => { const q = -1 + i / 20, zv = (v) => q * (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v - 0.001), a = glassAt(zv(0), 0, -0.0035); return [glassAt(zv(vF), vF, -0.0020), glassAt(zv(0.012), 0.012, -0.0030), a, [a[0] - 0.002, a[1] - 0.030, a[2]], [a[0] - 0.002, a[1] - 0.095, a[2]]]; }), true), new THREE.MeshStandardMaterial({ name: 'cowlInner', color: 0x050506, roughness: 0.95, side: THREE.DoubleSide }), 'cowlInner', false);

  // --------------------------------------------------------------- wipers: flat blades on the glass's foot, arms from their wells
  const satin = outdoors(new THREE.MeshStandardMaterial({ name: 'wiperArm', color: 0x0d0d0e, roughness: 0.42 })), rub = outdoors(new THREE.MeshStandardMaterial({ name: 'wiperBlade', color: 0x0b0b0c, roughness: 0.62 }));
  const up = [n[0], n[1], 0], slope = [-n[1], n[0], 0];
  const RB = (w, h, r = 0.3) => { const c = r * Math.min(w, h), P = []; for (const [sx, sy, a0] of [[1, 0, -90], [1, 1, 0], [-1, 1, 90], [-1, 0, 180]]) for (let k = 0; k <= 3; k++) { const a = (a0 + 30 * k) * Math.PI / 180; P.push([sx * (w / 2 - c) + c * Math.cos(a), (sy ? h - c : c) + c * Math.sin(a)]); } return [...P, P[0]]; };
  for (const [pz, px, cz, z0, z1, v0, v1] of [[0.055, 4.118, 0.482, 0.768, 0.254, 0.038, 0.022], [-0.668, 4.034, -0.200, 0.115, -0.430, 0.020, 0.022]]) {
    const V = (z) => v0 + (v1 - v0) * (z - z0) / (z1 - z0), M = 33, line = (o) => (i) => { const t = i / (M - 1), z = z0 + (z1 - z0) * t; return [glassAt(z, V(z), o), slope, up]; };
    const taper = (f) => (i) => { const t = i / (M - 1), k = Math.min(1, 0.35 + 6 * Math.min(t, 1 - t)), [p, a, b] = f(i); return [p, a.map((q) => q * k), b.map((q) => q * (0.5 + 0.5 * k))]; };
    root.add(sweep(M, taper(line(0.0080)), [[0.0065, 0], [0.0068, 0.0022], [0.0040, 0.0050], [0.0012, 0.0100], [-0.0004, 0.0112], [-0.0022, 0.0100], [-0.0050, 0.0042], [-0.0068, 0.0020], [-0.0065, 0], [0.0065, 0]], rub, 'wiperBlade'));     // beam with its spoiler
    root.add(sweep(M, line(0.0022), [[0.0024, 0.0060], [0.0016, 0.0030], [0.0007, 0], [-0.0007, 0], [-0.0016, 0.0030], [-0.0024, 0.0060], [0.0024, 0.0060]], rub, 'wiperRubber'));
    const c = glassAt(cz, V(cz), 0.0105), box = (l, prof, t0) => sweep(2, (i) => [[c[0], c[1], c[2] + (i - 0.5) * l + t0], slope, up], prof, satin, 'wiperClip');
    root.add(box(0.062, RB(0.021, 0.0165), 0));
    // arm: hub in the well, a stout head, then the slim rod to the clip
    const hub = new THREE.CylinderGeometry(0.0145, 0.0165, 0.020, 28), hy = top(xf(pz) - px, pz); hub.translate(px, hy + 0.010, pz); add(hub, satin, 'wiperHub'); const cap = new THREE.SphereGeometry(0.0145, 24, 8, 0, 7, 0, Math.PI / 2); cap.scale(1, 0.45, 1); cap.translate(px, hy + 0.020, pz); add(cap, satin, 'wiperHubCap');
    const e = glassAt(cz - Math.sign(cz - pz) * 0.020, V(cz), 0.0200), A = new THREE.CubicBezierCurve3(new THREE.Vector3(px, hy + 0.012, pz), new THREE.Vector3(lerp(px, e[0], 0.28) - 0.008, hy + 0.034, pz + (cz - pz) * 0.28), new THREE.Vector3(lerp(px, e[0], 0.60) - 0.002, e[1] + 0.006, cz - (cz - pz) * 0.40), new THREE.Vector3(...e));
    root.add(sweep(41, (i) => { const t = i / 40, p = A.getPoint(t), T = A.getTangent(t), a = new THREE.Vector3(0, 1, 0).cross(T).normalize(), b = T.clone().cross(a).normalize(), k = 1 - 0.42 * ss(0.30, 0.42, t), h = 1 - 0.30 * ss(0.30, 0.42, t); return [[p.x, p.y, p.z], [a.x * k, a.y * k, a.z * k], [b.x * h, b.y * h, b.z * h]]; }, RB(0.028, 0.0130), satin, 'wiperArm'));
  }

  // --------------------------------------------------------------- washer nozzles, antenna (passenger side only, 18 cm: 1957, 2772)
  const fitting = outdoors(new THREE.MeshStandardMaterial({ name: 'cowlTrim', color: 0x101011, roughness: 0.55 })), bits = [];
  for (const z of [0.312, -0.308]) { const q = new THREE.SphereGeometry(1, 20, 12, 0, 7, 0, Math.PI / 2), x = 4.150; q.scale(0.013, 0.0085, 0.009); q.rotateZ(0.12); q.translate(x, top(xf(z) - x, z) - 0.0006, z); bits.push(q); }
  { const x = 3.966, z = 0.816, y = top(xf(z) - x, z), lathe = new THREE.LatheGeometry([[0.0125, -0.004], [0.0125, 0.0035], [0.0112, 0.0060], [0.0082, 0.0085], [0.0070, 0.0170], [0.0058, 0.0215], [0.0047, 0.030], [0.0040, 0.080], [0.0031, 0.174], [0.0026, 0.1775], [0.0012, 0.1795], [0, 0.180]].map(([r, h]) => new THREE.Vector2(r, h)), 28); lathe.translate(x, y, z); bits.push(lathe); }
  add(mergeGeometries(bits.map((q) => q.toNonIndexed())), fitting, 'cowlAntenna');
}
