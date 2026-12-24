// Storage you can actually look into: centre console (photos 5488, 5490, 7874, 7875, 5806) and glovebox.
// Console: tan box with a hollow, lined bin under a hinged armrest (tan top and nose, black cheeks); ahead of
// it a satin deck between chrome-topped rails with an open bin on the driver's side, two cupholders in line on the
// passenger's side and a ribbed phone tray against the stack; open cubbies in both flanks; two rear cupholders.
// Glovebox: the lower dash is really cut open; the door carries a bucket that tilts out with it.
// Not visible in any photo, so inferred: the inside of the console bin (tray, mat) and the glovebox bucket.
import * as THREE from 'three';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox, roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { PM } from './doorpanel.js';
import { DM } from './dash-kit.js';
import { ss, lerp, edge, fillet, dense, relief, loft, cap, bead, stitches } from './sculpt.js';

const cache = new Map();
const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const M = {
  liner: () => std('binLiner', { color: 0x232325, roughness: 0.96, side: THREE.DoubleSide }),   // flocked lining
  deck: () => std('consoleSatin', { color: 0x222326, roughness: 0.46, metalness: 0.05 }),
};
const mesh = (parent, geo, m, name, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
const rr = (w, h, r, cx = 0, cy = 0) => fillet([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], r, 6);
const circle = (cx, cy, r, n = 36) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

/** Lined well: closed plan contour [[x, z], ...] at height y0, walls going down `depth` (inset by `taper`), coved into a floor. */
function wellGeo(loop, y0, depth, { taper = 0.004, cove = 0.008 } = {}) {
  const n = loop.length; let cx = 0, cz = 0; loop.forEach((p) => { cx += p[0] / n; cz += p[1] / n; });
  const N = loop.map((p, i) => { const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n]; let x = b[1] - a[1], z = -(b[0] - a[0]); const l = Math.hypot(x, z) || 1; x /= l; z /= l; return x * (cx - p[0]) + z * (cz - p[1]) < 0 ? [-x, -z] : [x, z]; });
  const S = [[0, 0], [taper * 0.5, -depth * 0.5], [taper, -depth + cove]]; for (let k = 1; k <= 4; k++) { const a = (k / 4) * Math.PI / 2; S.push([taper + cove * (1 - Math.cos(a)), -depth + cove - cove * Math.sin(a)]); }
  const pos = [], idx = [], R = S.length; loop.forEach((p, i) => S.forEach(([d, h]) => pos.push(p[0] + N[i][0] * d, y0 + h, p[1] + N[i][1] * d)));
  let area = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const ccw = area > 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = ((i + 1) % n) * R + j; if (ccw) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const c = pos.length / 3; pos.push(cx, y0 - depth, cz); for (let i = 0; i < n; i++) { const a = i * R + R - 1, b = ((i + 1) % n) * R + R - 1; if (ccw) idx.push(a, b, c); else idx.push(b, a, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Vertical band around a plan contour from y0 down to y1. */
function skirtGeo(loop, y0, y1) {
  const n = loop.length, pos = [], idx = []; for (const [x, z] of loop) pos.push(x, y0, z, x, y1, z);
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** plate lying flat: outline and holes in (x, z), top face at y */
function flatPlate(parent, outline, holes, y, t, b, m, name) {
  const sh = shapeFrom(outline.map(([x, z]) => [x, -z])); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const o = slab(sh, t, b, m, 2); o.geometry.rotateX(-Math.PI / 2); o.position.y = y; o.name = name; parent.add(o); return o;
}

// ==================================================================== console
/** parent: seat-frame group (x along the cab); returns { lid } (hinge group, opens with +z rotation) */
export function buildConsole(parent, { floorY }) {
  const g = new THREE.Group(); g.name = 'console'; parent.add(g);
  const tan = mat('dashTan'), satin = PM.satin(), deck = M.deck(), liner = M.liner(), chrome = TM.chrome();
  const HW = 0.146, YL = 1.252, YD = 1.172, XB = 1.900, XF = 2.412, XE = 2.935;   // half width, box rim, deck height; box rear / front, stack

  // flanks: one tan skin per side with the cubby cut through it, satin rail along its top edge
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.z = s * HW; if (s > 0) f.scale.z = -1; g.add(f);
    const cub = fillet([[2.470, 0.930], [2.455, 1.066], [2.815, 1.070], [2.880, 1.030], [2.850, 0.985]], [0.022, 0.018, 0.035, 0.028, 0.03], 6);
    const nf = (x, y) => 0.004 - 0.010 * ss(1.02, 0.84, y) + 0.006 * ss(2.43, 2.39, x) - 0.003 * ss(1.19, 1.25, y);
    mesh(f, relief(fillet([[XB, floorY + 0.006], [XE, floorY + 0.006], [XE, 1.100], [XF + 0.004, 1.100], [XF + 0.004, YL], [XB, YL]], [0.01, 0.006, 0.006, 0.0, 0.010, 0.010], 4), [cub], nf, { roll: 0.0055, skirt: -0.02, holeSkirt: (x, y) => nf(x, y) - 0.014, cell: 0.036, step: 0.04 }), tan, 'consoleFlank', true);
    const inner = cub.map(([x, y]) => [x + (x - 2.66) * 0.004, y + (y - 1.0) * 0.006]);
    const rows = [0, 1, 2, 3].map((i) => { const k = i === 3 ? 0.965 : 1, r = inner.map(([x, y]) => [2.66 + (x - 2.66) * k, 1.0 + (y - 1.0) * k, i === 0 ? nf(x, y) - 0.009 : [0, -0.060, -0.098, -0.104][i]]); r.push(r[0]); return r; });
    mesh(f, loft(rows, { flip: true }), liner, 'consoleCubby'); mesh(f, cap(rows[3].slice(0, -1), [0, 0, 1]), liner, 'consoleCubbyBack');
    // rail: satin face leaning in, rising to the stack; bright strip on top
    const lift = (x) => 0.022 * ss(2.76, XE, x), sec = [[-0.006, 1.0800], [0.0085, 1.0805], [0.0135, 1.0835], [0.0152, 1.0890], [0.0140, 1.1150], [0.0105, 1.1450], [0.0060, 1.1680], [0.0030, 1.1760], [-0.0020, 1.1800], [-0.0060, 1.1812], [-0.0265, 1.1812], [-0.0285, 1.1795], [-0.0290, 1.1690]];
    const rail = [], strip = []; for (let i = 0; i <= 26; i++) { const x = lerp(XF - 0.004, XE, i / 26), e = edge(x - XF + 0.004, 0.006), l = lift(x); rail.push(sec.map(([n, y]) => [x, y + l - (y > 1.13 ? e : 0), n - e])); strip.push([[-0.0065, 1.1806], [-0.0068, 1.1826], [-0.0082, 1.1832], [-0.0245, 1.1832], [-0.0258, 1.1826], [-0.0262, 1.1806]].map(([n, y]) => [x + 0.002, y + l - e, n])); }
    mesh(f, loft(rail), satin, 'consoleRail', true); mesh(f, cap(rail[0], [-1, 0, 0]), satin, 'consoleRailEnd'); mesh(f, loft(strip), DM.knurl(), 'consoleRailStrip');
    mesh(f, bead(strip.map((r) => [r[0][0], r[0][1] + 0.0008, r[0][2] + 0.0012]), 0.0011, { seg: 6, per: 1 }), chrome, 'consoleRailEdge');
  }
  // box ends + rim round the bin
  for (const [x, w] of [[XB + 0.007, 0], [XF - 0.003, 1]]) { const b = rbox(0.014, YL - floorY - 0.02, 2 * HW - 0.016, w ? deck : tan, { r: 0.004 }); b.position.set(x, (YL + floorY) / 2, 0); b.name = 'consoleBoxEnd'; b.receiveShadow = true; g.add(b); }
  const bx = [1.946, 2.368], bz = 0.118, xm = (bx[0] + bx[1]) / 2, plan = rr(bx[1] - bx[0], bz * 2, 0.022, xm, 0);
  flatPlate(g, rr(XF - XB + 0.002, 2 * HW - 0.002, 0.012, (XF + XB) / 2 + 0.001, 0), [plan], YL + 0.0050, 0.014, 0.0022, deck, 'consoleRim');
  // the bin: 25 cm deep, flocked, ribbed mat, support rails, lift-out tray at the front
  const DEEP = 0.250;
  mesh(g, wellGeo(dense(plan, 0.03, true), YL + 0.0035, DEEP, { taper: 0.008, cove: 0.012 }), liner, 'consoleBin');
  {
    const y = YL - DEEP + 0.0095; flatPlate(g, rr(0.376, 0.190, 0.02, xm, 0), [], y, 0.005, 0.001, TM.rubber(), 'consoleBinMat');
    for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.0018, 0.004), TM.rubber()); r.position.set(xm, y + 0.0007, -0.076 + i * 0.019); r.name = 'consoleMatRib'; g.add(r); }
  }
  for (const s of [-1, 1]) { const r = rbox(0.392, 0.006, 0.008, deck, { r: 0.002 }); r.position.set(xm, YL - 0.0615, s * (bz - 0.0045)); r.name = 'consoleTrayRail'; g.add(r); }
  { // tray: thin-walled, two compartments, hung on the rails
    const xa = bx[1] - 0.150, xb = bx[1] - 0.012, w = 0.212, yT = YL - 0.018, o = rr(xb - xa, w, 0.012, (xa + xb) / 2, 0), c1 = dense(rr(0.080, w - 0.012, 0.010, xb - 0.046, 0), 0.03, true), c2 = dense(rr(0.040, w - 0.012, 0.010, xa + 0.026, 0), 0.03, true);
    flatPlate(g, o, [c1, c2], yT, 0.004, 0.0012, deck, 'consoleTrayRim'); for (const c of [c1, c2]) mesh(g, wellGeo(c, yT - 0.001, 0.034, { taper: 0.003, cove: 0.006 }), liner, 'consoleTray');
    mesh(g, skirtGeo(o, yT - 0.002, yT - 0.040), liner, 'consoleTrayShell'); flatPlate(g, rr(xb - xa - 0.003, w - 0.003, 0.011, (xa + xb) / 2, 0), [], yT - 0.0385, 0.002, 0, deck, 'consoleTrayBottom');
  }

  // ---- armrest lid
  const lid = new THREE.Group(); lid.name = 'consoleLid'; lid.position.set(XB + 0.018, YL + 0.006, 0); g.add(lid);
  {
    const L = 0.494, W = 0.1565, H = 0.083, xs = [0, 0.0006, 0.002, 0.005, 0.009, 0.014]; for (let i = 1; i < 16; i++) xs.push(lerp(0.014, L - 0.046, i / 16)); for (const d of [0.046, 0.038, 0.030, 0.023, 0.0165, 0.011, 0.0065, 0.003, 0.0008, 0]) xs.push(L - d);
    const ZS = 0.122, col = (x) => {                             // half section, bottom → crown: [z, y]
      const eR = edge(x, 0.013), eF = edge(L - x, 0.045), eT = edge(L - x, 0.040) + eR, w = W - eF * 0.95 - eR, h = H - eT, zs = ZS - eF * 0.85, r = Math.min(0.030, h - 0.012), c = [[w - 0.006, 0.002], [w - 0.0015, 0.004], [w, 0.0085], [w + 0.0012, 0.022], [w + 0.0012, h - r - 0.004]];
      for (let k = 1; k <= 7; k++) { const a = (k / 8) * Math.PI / 2; c.push([lerp(w - r, w + 0.0012, Math.cos(a)), h - r - 0.004 + (r + 0.002) * Math.sin(a)]); }
      const ys = h - 0.0015; c.push([zs + 0.0016, ys + 0.0004], [zs, ys - 0.0016]);
      return { side: c, seam: [zs, ys - 0.0016], top: [[zs, ys - 0.0016], [zs - 0.0016, ys + 0.0006], ...[0.92, 0.75, 0.5, 0.25, 0].map((q) => [zs * q, ys + 0.0006 + 0.005 * (1 - q * q)])] };
    };
    const full = (x, half) => { const up = half.map(([z, y]) => [x, y, z]); return [...up, ...up.slice(0, -1).reverse().map(([a, y, n]) => [a, y, -n])]; };
    for (const s of [-1, 1]) mesh(lid, loft(xs.map((x) => col(x).side.map(([z, y]) => [x, y, -s * z])), { flip: s > 0 }), mat('leatherTruckBlack'), 'consoleLidCheek', true);
    mesh(lid, loft(xs.map((x) => full(x, col(x).top))), mat('leatherTan'), 'consoleLidTop', true);
    // nose: the tan cover carries on down the front between the cheeks
    const a = col(L), r = col(0); mesh(lid, cap(full(L, [...a.side, ...a.top.slice(1)]), [1, 0, 0]), mat('leatherTan'), 'consoleLidNose'); mesh(lid, cap(full(0, [...r.side, ...r.top.slice(1)]), [-1, 0, 0]), mat('leatherTruckBlack'), 'consoleLidRear');
    for (const s of [-1, 1]) mesh(lid, stitches((t) => { const x = lerp(0.012, L - 0.006, t), q = col(x); return [x, q.seam[1] + 0.0016, s * (q.seam[0] + 0.0050)]; }, 86, 0.0006), PM.thread(), 'consoleLidStitch');
    // underside: moulded inner panel with a lined field, plus the latch
    flatPlate(lid, rr(L - 0.028, 2 * W - 0.022, 0.03, L / 2 - 0.002, 0), [], 0.0035, 0.006, 0.0018, deck, 'consoleLidUnder');
    { const o = slab(shapeFrom(rr(0.37, 0.20, 0.022, L / 2 - 0.014, 0)), 0.004, 0.0015, liner, 2); o.geometry.rotateX(Math.PI / 2); o.position.y = -0.0040; o.name = 'consoleLidLiner'; lid.add(o); }
    const lt = rbox(0.010, 0.024, 0.060, deck, { r: 0.0035 }); lt.position.set(L + 0.0005, 0.013, 0); lt.name = 'consoleLatch'; lid.add(lt);
  }

  // ---- deck ahead of the box: bin (driver), cupholders (passenger), phone tray
  const cups = [[2.482, 0.062], [2.592, 0.062]], bin = dense(rr(0.236, 0.092, 0.014, 2.540, -0.062), 0.03, true), tray = dense(rr(0.170, 0.214, 0.012, 2.800, 0), 0.03, true);
  const cup = circle(0, 0, 0.0415), cupLoops = cups.map(([x, z]) => cup.map(([a, b]) => [x + a, z + b]));
  flatPlate(g, rr(XE - XF + 0.010, 0.236, 0.006, (XE + XF) / 2, 0), [bin, tray, ...cupLoops], YD, 0.016, 0.0022, deck, 'consoleDeck');
  mesh(g, wellGeo(bin, YD - 0.002, 0.092, { taper: 0.004, cove: 0.008 }), liner, 'consoleWell'); mesh(g, wellGeo(tray, YD - 0.002, 0.046, { taper: 0.003, cove: 0.007 }), liner, 'consoleWell');
  cups.forEach(([x, z], i) => {
    mesh(g, wellGeo(cupLoops[i], YD - 0.002, 0.078, { taper: 0.0045, cove: 0.005 }), liner, 'cupholder');
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.0305, 0.0305, 0.003, 32), TM.rubber()); pad.position.set(x, YD - 0.0780, z); pad.name = 'cupholderPad'; g.add(pad);
    for (let k = 0; k < 3; k++) { const q = (k / 3) * Math.PI * 2 + 0.5, f = rbox(0.0075, 0.040, 0.016, deck, { r: 0.003 }); f.position.set(x + Math.cos(q) * 0.0375, YD - 0.034, z + Math.sin(q) * 0.0375); f.rotation.y = -q; f.name = 'cupholderFinger'; g.add(f); }
  });
  { // frame of the lift-out cupholder insert with its two release tabs (5806) + the cross bar ahead of it
    mesh(g, bead(dense(rr(0.262, 0.226, 0.014, 2.540, 0), 0.03, true).map(([x, z]) => [x, YD + 0.0002, -z]), 0.0022, { closed: true, seg: 6 }), satin, 'cupholderFrame');
    for (const z of [0.0165, 0.1065]) { const t = slab(roundedRectShape(0.040, 0.017, 0.004), 0.006, 0.0018, satin, 2); t.geometry.rotateX(-Math.PI / 2); t.position.set(2.537, YD + 0.0036, z); t.name = 'cupholderTab'; g.add(t); }
    const bar = rbox(0.018, 0.012, 0.230, satin, { r: 0.004 }); bar.position.set(2.692, YD + 0.0035, 0); bar.name = 'consoleCrossBar'; g.add(bar);
    // gloss bar across the back of the tray with a knurled metal insert and bright edges (5488, 7875)
    const T = new THREE.Group(); T.position.set(2.8850, YD + 0.0060, 0); T.rotation.z = 0.35; g.add(T); const put = (o, x, y, z, n) => { o.position.set(x, y, z); o.name = n; o.receiveShadow = true; T.add(o); };
    put(rbox(0.034, 0.008, 0.212, PM.piano(), { r: 0.003 }), 0, 0, 0, 'trayBar'); put(rbox(0.0024, 0.0024, 0.206, chrome, { r: 0.001 }), -0.0148, 0.0040, 0, 'trayBarEdge'); put(rbox(0.0024, 0.0024, 0.206, chrome, { r: 0.001 }), 0.0148, 0.0040, 0, 'trayBarEdge');
    const kn = loft([-1, 1].map((q) => [[-0.0105, 0.0042], [-0.0095, 0.0054], [0.0095, 0.0054], [0.0105, 0.0042]].map(([x, y]) => [x, y, -(0.030 + q * 0.050)])), { flip: true }); put(new THREE.Mesh(kn, DM.knurl()), 0, 0, 0, 'trayBarKnurl');
  }
  { // ribbed charging pad (5806)
    const pad = rbox(0.142, 0.005, 0.186, TM.rubber(), { r: 0.0024 }); pad.position.set(2.800, YD - 0.0455, 0); pad.name = 'phonePad'; g.add(pad);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const r = rbox(0.026, 0.0022, 0.022, TM.rubber(), { r: 0.001 }); r.position.set(2.752 + i * 0.032, YD - 0.0425, -0.042 + j * 0.028); r.name = 'phonePadRib'; g.add(r); }
  }

  // ---- rear end: gloss black, chrome line, two cupholders for the back seat (5488)
  {
    const xa = 1.784, xb = XB + 0.004, hw = 0.128, yr = 1.236, xc = (xa + xb) / 2, out = dense(rr(xb - xa, 2 * hw, 0.022, xc, 0), 0.03, true), loops = [-0.058, 0.058].map((z) => cup.map(([a, b]) => [1.838 + a * 0.93, z + b * 0.93]));
    flatPlate(g, out, loops, yr, 0.014, 0.0035, PM.piano(), 'consoleRearDeck'); loops.forEach((l) => mesh(g, wellGeo(l, yr - 0.002, 0.070, { taper: 0.004, cove: 0.005 }), liner, 'rearCupholder'));
    mesh(g, skirtGeo(out, yr - 0.006, floorY + 0.004), liner, 'consoleRearShell');
    mesh(g, bead(dense(rr(xb - xa - 0.010, 2 * hw - 0.010, 0.018, xc, 0), 0.03, true).map(([x, z]) => [x, yr + 0.0004, -z]), 0.0015, { closed: true, seg: 6 }), chrome, 'consoleRearLine');
    const st = rbox(0.009, 0.010, 0.280, chrome, { r: 0.003 }); st.position.set(XB + 0.008, YL + 0.0065, 0); st.name = 'consoleHingeStrip'; g.add(st);
  }
  return { lid, group: g };
}
