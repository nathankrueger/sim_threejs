// Cowl: the wide matte panel between the hood's bowed rear edge and the glass, with its louvred air slots, washer nozzles and wiper wells, the glass's black
// foot, both wipers at rest and the short antenna. Measured on 2772 (camera solved with 1957 and 9575); heights from 1957.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, flow, hoodRear, hoodSkin } from './dims.js';
import { outdoors } from './mats.js';
import { sheet } from './hood.js';
import { sweep } from './body-cab.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, GAP = 0.0048, ZO = 0.8445;
/** Rear edge of the panel at half-width z (2772), never behind the glass's own foot. */
const foot = flow([[-0.15, 4.083], [0, 4.087], [0.15, 4.083], [0.30, 4.072], [0.47, 4.030], [0.60, 3.991], [0.70, 3.952], [0.80, 3.905], [0.92, 3.850]], 0.03);
// air slots: z, rear and front end (x)
const SLOTS = [[0.667, 3.987, 4.088], [0.611, 4.007, 4.103], [0.557, 4.022, 4.120], [0.503, 4.040, 4.126], [0.457, 4.053, 4.087], [0.412, 4.070, 4.100], [0.362, 4.080, 4.173], [0.305, 4.088, 4.181], [0.249, 4.096, 4.186], [0.194, 4.114, 4.192], [0.138, 4.136, 4.196], [0.088, 4.157, 4.199],
  [-0.034, 4.110, 4.201], [-0.083, 4.108, 4.204], [-0.135, 4.106, 4.201], [-0.190, 4.101, 4.193], [-0.243, 4.095, 4.188], [-0.292, 4.088, 4.180], [-0.343, 4.080, 4.172], [-0.400, 4.070, 4.100], [-0.457, 4.056, 4.090], [-0.560, 4.058, 4.112]];
const WELL = [[0.045, 4.120, 0.050, 0.040], [-0.665, 4.020, 0.105, 0.050]];        // wiper wells: z, x, half length, half width

export function buildCowl(root, wsPoint) {
  const W = (z) => D.windshield.bx + 0.04 * (1 - (z / D.windshield.bw) ** 2), xf = (z) => hoodRear(z) - GAP * Math.hypot(1, (hoodRear(z + 1e-3) - hoodRear(z - 1e-3)) / 2e-3), xr = (z) => Math.max(foot(Math.abs(z)), W(z) + 0.010 + 0.022 * ss(0.812, 0.838, Math.abs(z)));
  const add = (g, m, n, shadow = true) => { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = shadow; o.receiveShadow = true; root.add(o); return o; };
  const yF = (z) => hoodSkin(hoodRear(z) + 0.004, z, false) - 0.0012, groove = (z) => hoodSkin(hoodRear(z) + 0.004, z) - hoodSkin(hoodRear(z) + 0.004, z, false);
  const yR = (z) => { const a = Math.abs(z); return 1.511 + 0.010 * ss(0.48, 0.72, a) - 0.015 * ss(0.785, 0.843, a); };
  const dip = (x, z) => WELL.reduce((d, [wz, wx, lz, lx]) => d + 0.013 * (1 - ss(0.55, 1.0, Math.hypot((z - wz) / lz, (x - wx) / lx))), 0);
  /** Height of the panel, d behind its front edge; the hood's grooves run out in it (the small wedges beside the slots). */
  const top = (d, z) => { const w = xf(z) - xr(z), t = Math.min(1, Math.max(0, d / w)), a = yF(z); return a + (yR(z) - a) * t + groove(z) * (1 - ss(0.05, 0.80, t)) - dip(xf(z) - d, z); };

  // --------------------------------------------------------------- panel
  const N = 380, side = [[ZO, 0.020], [ZO, 0.0045], [ZO - 0.0012, 0.0014], [ZO - 0.0045, 0]], zs = [...side.map(([z, d]) => [-z, d]), ...Array.from({ length: N - 1 }, (_, i) => [-(ZO - 0.0045) + 2 * (ZO - 0.0045) * (i + 1) / N, 0]), ...side.map(([z, d]) => [z, d]).reverse()], uv = [];
  const rows = zs.map(([z, drop]) => {
    const x0 = xf(z), w = x0 - xr(z), h = (d) => top(d, z) - drop, P = [[0, h(0.0045) - 0.055], [0, h(0.0045) - 0.0045], [0.0012, h(0.0045) - 0.0013], [0.0045, h(0.0045)]];
    for (let i = 1; i <= 26; i++) { const d = 0.0045 + (w - 0.024 - 0.0045) * i / 26; P.push([d, h(d)]); }
    P.push([w - 0.018, h(w - 0.018) + 0.0016], [w - 0.012, h(w - 0.012) + 0.0024], [w - 0.006, h(w - 0.006) + 0.0010], [w - 0.002, h(w - 0.002) - 0.0025], [w, h(w) - 0.007], [w, h(w) - 0.016]);
    for (const [d] of P) uv.push((z + ZO) / (2 * ZO), d / w); return P.map(([d, y]) => [x0 - d, y, z]);
  });
  const g = sheet(rows, true); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); add(g, panelMat(xf, xr), 'cowlPanel');

  // --------------------------------------------------------------- rubber seal under the shut line, on the panel's front edge
  const black = outdoors(new THREE.MeshStandardMaterial({ name: 'cowlSeal', color: 0x070708, roughness: 0.9, side: THREE.DoubleSide }));
  add(sheet(Array.from({ length: 141 }, (_, i) => { const z = -0.852 + 1.704 * i / 140, x = hoodRear(z), y = yF(z) + Math.min(0, groove(z)); return [[-0.006, -0.014], [-0.004, -0.0210], [0.003, -0.0225], [0.011, -0.0280], [0.018, -0.0355], [0.018, -0.062]].map(([d, dy]) => [x + d, y + dy, z]); }), true), black, 'cowlSeal', false);

  // --------------------------------------------------------------- foot of the glass: black, from the panel up over the lowest 5 cm of the windshield
  const n = [0.522, 0.853], vF = 0.056, glassAt = (z, v, off) => { const p = wsPoint(0.5 + 0.5 * z / (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v), v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2]]; };
  add(sheet(Array.from({ length: 81 }, (_, i) => { const q = -1 + 2 * i / 80, z = q * (D.windshield.bw - 0.001), a = xr(z) + 0.002, y = yR(z) - 0.010, b = W(z), k = (t) => { const f = glassAt(z, 0, 0.002); return [a + (f[0] - a) * t, y + (f[1] - y) * t - 0.012 * t * (1 - t) * Math.min(1, (a - b) / 0.10), z]; }, zv = (v) => q * (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v - 0.001); return [k(0), k(0.25), k(0.5), k(0.75), k(0.93), glassAt(zv(0.004), 0.004, 0.0020), glassAt(zv(0.02), 0.02, 0.0018), glassAt(zv(0.04), 0.04, 0.0016), glassAt(zv(vF), vF, 0.0012)]; }), true),
    outdoors(new THREE.MeshStandardMaterial({ name: 'cowlGlassFoot', color: 0x050506, roughness: 0.16, side: THREE.DoubleSide })), 'cowlGlassFoot', false);

  // its dull inner side, seen over the dash from the seats, and a wall down from it: nothing shines through under the glass
  add(sheet(Array.from({ length: 41 }, (_, i) => { const q = -1 + i / 20, zv = (v) => q * (D.windshield.bw + (D.windshield.tw - D.windshield.bw) * v - 0.001), a = glassAt(zv(0), 0, -0.0035); return [glassAt(zv(vF), vF, -0.0020), glassAt(zv(0.02), 0.02, -0.0030), a, [a[0] - 0.002, a[1] - 0.030, a[2]], [a[0] - 0.002, a[1] - 0.095, a[2]]]; }), true), new THREE.MeshStandardMaterial({ name: 'cowlInner', color: 0x050506, roughness: 0.95, side: THREE.DoubleSide }), 'cowlInner', false);

  // --------------------------------------------------------------- wipers: flat blades on the glass's foot, arms from their wells
  const satin = outdoors(new THREE.MeshStandardMaterial({ name: 'wiperArm', color: 0x0d0d0e, roughness: 0.42 })), rub = outdoors(new THREE.MeshStandardMaterial({ name: 'wiperBlade', color: 0x0b0b0c, roughness: 0.62 }));
  const up = [n[0], n[1], 0], slope = [-n[1], n[0], 0];
  const RB = (w, h, r = 0.3) => { const c = r * Math.min(w, h), P = []; for (const [sx, sy, a0] of [[1, 0, -90], [1, 1, 0], [-1, 1, 90], [-1, 0, 180]]) for (let k = 0; k <= 3; k++) { const a = (a0 + 30 * k) * Math.PI / 180; P.push([sx * (w / 2 - c) + c * Math.cos(a), (sy ? h - c : c) + c * Math.sin(a)]); } return [...P, P[0]]; };
  for (const [pz, px, cz, z0, z1, v0, v1] of [[0.055, 4.118, 0.485, 0.775, 0.235, 0.038, 0.070], [-0.668, 4.034, -0.235, 0.105, -0.480, 0.062, 0.062]]) {
    const V = (z) => v0 + (v1 - v0) * (z - z0) / (z1 - z0), M = 33, line = (o) => (i) => { const t = i / (M - 1), z = z0 + (z1 - z0) * t; return [glassAt(z, V(z), o), slope, up]; };
    const taper = (f) => (i) => { const t = i / (M - 1), k = Math.min(1, 0.35 + 6 * Math.min(t, 1 - t)), [p, a, b] = f(i); return [p, a.map((q) => q * k), b.map((q) => q * (0.5 + 0.5 * k))]; };
    root.add(sweep(M, taper(line(0.0080)), [[0.0065, 0], [0.0068, 0.0022], [0.0040, 0.0050], [0.0012, 0.0100], [-0.0004, 0.0112], [-0.0022, 0.0100], [-0.0050, 0.0042], [-0.0068, 0.0020], [-0.0065, 0], [0.0065, 0]], rub, 'wiperBlade'));     // beam with its spoiler
    root.add(sweep(M, line(0.0022), [[0.0024, 0.0060], [0.0016, 0.0030], [0.0007, 0], [-0.0007, 0], [-0.0016, 0.0030], [-0.0024, 0.0060], [0.0024, 0.0060]], rub, 'wiperRubber'));
    const c = glassAt(cz, V(cz), 0.0105), box = (l, prof, t0) => sweep(2, (i) => [[c[0], c[1], c[2] + (i - 0.5) * l + t0], slope, up], prof, satin, 'wiperClip');
    root.add(box(0.062, RB(0.021, 0.0165), 0));
    // arm: hub in the well, a stout head, then the slim rod to the clip
    const hub = new THREE.CylinderGeometry(0.0145, 0.0165, 0.020, 28), hy = top(xf(pz) - px, pz); hub.translate(px, hy + 0.010, pz); add(hub, satin, 'wiperHub'); const cap = new THREE.SphereGeometry(0.0145, 24, 8, 0, 7, 0, Math.PI / 2); cap.scale(1, 0.45, 1); cap.translate(px, hy + 0.020, pz); add(cap, satin, 'wiperHubCap');
    const e = glassAt(cz - Math.sign(cz - pz) * 0.020, V(cz), 0.0200), A = new THREE.CubicBezierCurve3(new THREE.Vector3(px, hy + 0.012, pz), new THREE.Vector3(px - 0.030, hy + 0.034, pz + (cz - pz) * 0.28), new THREE.Vector3(e[0] + 0.050, e[1] + 0.006, cz - (cz - pz) * 0.40), new THREE.Vector3(...e));
    root.add(sweep(41, (i) => { const t = i / 40, p = A.getPoint(t), T = A.getTangent(t), a = new THREE.Vector3(0, 1, 0).cross(T).normalize(), b = T.clone().cross(a).normalize(), k = 1 - 0.42 * ss(0.30, 0.42, t), h = 1 - 0.30 * ss(0.30, 0.42, t); return [[p.x, p.y, p.z], [a.x * k, a.y * k, a.z * k], [b.x * h, b.y * h, b.z * h]]; }, RB(0.028, 0.0130), satin, 'wiperArm'));
  }

  // --------------------------------------------------------------- washer nozzles, antenna (passenger side only, 18 cm: 1957, 2772)
  const plastic = outdoors(new THREE.MeshStandardMaterial({ name: 'cowlTrim', color: 0x101011, roughness: 0.55 })), bits = [];
  for (const z of [0.312, -0.308]) { const q = new THREE.SphereGeometry(1, 20, 12, 0, 7, 0, Math.PI / 2), x = 4.150; q.scale(0.013, 0.0085, 0.009); q.rotateZ(0.12); q.translate(x, top(xf(z) - x, z) - 0.0006, z); bits.push(q); }
  { const x = 3.966, z = 0.816, y = top(xf(z) - x, z), lathe = new THREE.LatheGeometry([[0.0125, -0.004], [0.0125, 0.0035], [0.0112, 0.0060], [0.0082, 0.0085], [0.0070, 0.0170], [0.0058, 0.0215], [0.0047, 0.030], [0.0040, 0.080], [0.0031, 0.174], [0.0026, 0.1775], [0.0012, 0.1795], [0, 0.180]].map(([r, h]) => new THREE.Vector2(r, h)), 28); lathe.translate(x, y, z); bits.push(lathe); }
  add(mergeGeometries(bits.map((q) => q.toNonIndexed())), plastic, 'cowlAntenna');
}

/** Grey, faintly grained plastic with the louvred slots drawn in: from further away they melt into one even grey, never into dots. */
function panelMat(xf, xr) {
  const w = 4096, h = 512, make = (draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const slots = (g, rim, floor, slit) => { for (const [z, a, b] of SLOTS) for (let k = 0; k < 40; k++) {   // each slot in strips across its width: its ends follow the panel's curve
    const HW = 0.0165, z0 = z - HW + 2 * HW * k / 40, zc = z0 + HW / 40, T = (x) => (xf(zc) - x) / (xf(zc) - xr(zc)), X = (z0 + ZO) / (2 * ZO) * w, dX = 2 * HW / 40 / (2 * ZO) * w + 0.6, r = Math.max(0, Math.abs(zc - z) - HW + 0.005), o = 0.005 - Math.sqrt(Math.max(0, 0.005 ** 2 - r * r)), Y0 = (1 - T(a + o)) * h, Y1 = (1 - T(b - o)) * h, e = 0.0016 / 0.14 * h;
    g.fillStyle = rim; g.fillRect(X, Y0, dX, Y1 - Y0); if (Math.abs(zc - z) > HW - 0.0014) continue; const q = ((zc - z + HW) / 0.0055) % 1; g.fillStyle = q > 0.18 && q < 0.72 ? slit : floor; g.fillRect(X, Y0 + e, dX, Y1 - Y0 - 2 * e); } };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const map = make((g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); slots(g, '#484848', '#585858', '#050505'); }); map.colorSpace = THREE.SRGBColorSpace;
  const bump = make((g) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60000; i++) { const v = 186 + Math.floor(rnd() * 28); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } slots(g, '#707070', '#989898', '#101010'); });
  return outdoors(new THREE.MeshStandardMaterial({ name: 'cowlPlastic', color: 0x2b2c2f, roughness: 0.80, map, bumpMap: bump, bumpScale: 0.8, side: THREE.DoubleSide }));
}
