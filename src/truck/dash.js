// 2025 Super Duty Lariat instrument panel, from photos 5806, 5488, 1524 and 0111.
// Layers, top to bottom: stitched soft upper pad with a brow over the cluster and the
// HUD slot; chrome accent line that turns down beside the right-hand vent; black face with
// the 12" cluster, tall vaned vents and 12" SYNC screen; brushed "SUPER DUTY" ledge;
// HVAC panel with four chrome-ringed knobs and outlets; tan lower dash with glovebox.
// Face parts are authored in a frame with X = right, Y = up the face, Z = toward the driver.
import * as THREE from 'three';
import { TM, decalMat, dashSuperDutyMat } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { patch } from './loft.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map();
const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const satin = () => std('dashSatin', { color: 0x2a2b2e, roughness: 0.44, metalness: 0.05 });
const piano = () => std('dashPiano', { color: 0x070708, roughness: 0.12, metalness: 0.2 });
const cavity = () => std('dashCavity', { color: 0x030303, roughness: 0.95, side: THREE.DoubleSide });
const vane = () => std('dashVane', { color: 0x2c2d30, roughness: 0.4, metalness: 0.1 });
const brushed = () => std('dashBrushed', { color: 0x54575c, roughness: 0.33, metalness: 0.9 });
const thread = () => std('dashThread', { color: 0x4a4947, roughness: 0.85 });
const threadW = () => std('wheelThread', { color: 0x807b74, roughness: 0.85 });
const pad = () => { const m = std('dashPad', { color: 0x2f3033, roughness: 0.7 }); m.side = THREE.DoubleSide; return m; };
const knurl = () => std('knobBody', { color: 0x101112, roughness: 0.5, metalness: 0.3 });

/** All dash/wheel labels share one atlas (one material, so they merge into one draw call). */
const atlas = (() => {
  let c = null, m = null, x = 4, y = 4, row = 0; const W = 2048, H = 1024;
  return {
    mat: () => m,
    add(w, h, draw) {
      if (!c) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; c = cv.getContext('2d'); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m = new THREE.MeshStandardMaterial({ name: 'dashLabels', map: t, emissive: 0xdfe8ff, emissiveMap: t, emissiveIntensity: 0, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }
      if (x + w + 4 > W) { x = 4; y += row + 6; row = 0; }
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = c.strokeStyle = '#d9dde2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = 'round'; draw(c, w, h); c.restore();
      const r = { m, u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H }; x += w + 6; row = Math.max(row, h); m.map.needsUpdate = true; return r;
    },
  };
})();
const label = (key, w, h, draw) => atlas.add(w, h, draw);
/** plane for an atlas entry (or a plain material) */
function labelMesh(l, w, h) { const g = new THREE.PlaneGeometry(w, h); if (l.m) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, l.u0 + (l.u1 - l.u0) * uv.getX(i), l.v0 + (l.v1 - l.v0) * uv.getY(i)); } return new THREE.Mesh(g, l.m || l); }

export function buildDash(root, screens, out) {
  const g = new THREE.Group(); g.name = 'dash'; root.add(g);
  const TAU = 0.12, FX = 3.392, FY = 1.30;                      // face plane: 7° rake, origin on the centreline
  const add = (m, parent, x = 0, y = 0, z = 0, name = '') => { m.position.set(x, y, z); if (name) m.name = name; m.receiveShadow = true; parent.add(m); return m; };
  const frame = (x, y, z, tau) => {
    const f = new THREE.Group(), s = Math.sin(tau), c = Math.cos(tau);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, c, 0), new THREE.Vector3(-c, s, 0)));
    f.position.set(x, y, z); g.add(f); return f;
  };
  const F = frame(FX, FY, 0, TAU);
  const box = (a0, a1, b0, b1, r) => roundedRectShape(a1 - a0, b1 - b0, r, { cx: (a0 + a1) / 2, cy: (b0 + b1) / 2 });
  const hole = (a0, a1, b0, b1, r) => roundedRectShape(a1 - a0, b1 - b0, r, { cx: (a0 + a1) / 2, cy: (b0 + b1) / 2, path: true });
  /** face slab: outer face at c, thickness d, bevel b */
  const plate = (shape, c, d, b, m, name, parent = F) => add(slab(shape, d, b, m, 3), parent, 0, 0, c, name);
  const decal = (m, w, h, a, b, c, name, parent = F) => add(labelMesh(m, w, h), parent, a, b, c, name);
  const rod = (pts, r, m, name, parent = F, seg = 60) => add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.05), seg, r, 8), m), parent, 0, 0, 0, name);
  /** contrast stitching: short thread segments along a 3D polyline function p(t) → [x, y, z] */
  const stitch = (p, n, parent, name) => {
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.0056, 5, 1), thread(), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const a = new THREE.Vector3(...p((i + 0.1) / n)), b = new THREE.Vector3(...p((i + 0.75) / n)); m4.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(up, b.sub(a).normalize()), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); }
    im.name = name; parent.add(im); return im;
  };
  const seams = [];                                             // [point function, count]: batched into one instanced mesh at the end

  // --------------------------------------------------------------- upper pad
  const brow = (z) => ss(-0.70, -0.60, z) * ss(-0.15, -0.25, z);                                   // raised hood over the cluster
  const lipX = (z) => 3.392 - 0.026 * brow(z) + 0.05 * Math.pow(ss(0.80, 0.96, Math.abs(z)), 1.5), lipY = (z) => 1.543 + 0.012 * brow(z) - 0.012 * ss(0.8, 0.96, Math.abs(z));
  const padSec = (z) => {                                                                          // windshield → top → rolled lip → tucked underside
    const x = lipX(z), y = lipY(z);
    const gx = 3.916 + 0.04 * (1 - Math.min(1, (z / 0.83) ** 2));
    return [[gx, 1.509], [3.80, 1.512], [3.68, 1.527], [3.56, y - 0.004], [x + 0.10, y + 0.0045], [x + 0.045, y + 0.006], [x + 0.022, y + 0.004], [x + 0.008, y - 0.003], [x + 0.001, y - 0.013], [x + 0.002, y - 0.022], [x + 0.010, y - 0.029], [x + 0.05, y - 0.031], [3.62, 1.505]];
  };
  const padPt = (z, v) => { const s = padSec(z), k = v * (s.length - 1), i = Math.min(s.length - 2, Math.floor(k)), t = k - i, a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)]; const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); return [f(0), f(1), z]; };
  add(new THREE.Mesh(patch((u, v) => padPt(-0.955 + 1.91 * u, v), 180, 60, { flip: false }), pad()), g, 0, 0, 0, 'dashPad').castShadow = true;
  for (const v of [4.55 / 12, 4.95 / 12]) seams.push([(t) => { const z = -0.93 + 1.86 * t, p = padPt(z, v); return [p[0], p[1] + 0.0008, z]; }, 230]);
  // HUD projector slot in front of the driver + centre speaker tray (photo 0111)
  const flat = (x, z, tilt) => { const f = new THREE.Group(); f.position.set(x, 0, z); g.add(f); f.rotation.set(-Math.PI / 2, 0, 0); f.rotation.order = 'ZXY'; f.rotation.set(-Math.PI / 2 , 0, -Math.PI / 2); f.userData.tilt = tilt; return f; };
  const yTop = (x, z) => { let y = 1.5; for (let v = 0; v < 0.45; v += 0.004) { const p = padPt(z, v); if (p[0] <= x) { y = p[1]; break; } } return y; };
  const lay = (shape, x, z, lift, d, b, m, name) => { const s = slab(shape, d, b, m, 2), h = new THREE.Group(); const dy = (yTop(x + 0.03, z) - yTop(x - 0.03, z)) / 0.06; h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, dy, 0).normalize(), new THREE.Vector3(-dy, 1, 0).normalize())); h.position.set(x, yTop(x, z) + lift, z); s.name = name; s.receiveShadow = true; h.add(s); g.add(h); return h; };
  void flat;
  { const sh = roundedRectShape(0.33, 0.135, 0.02); sh.holes.push(roundedRectShape(0.29, 0.095, 0.012, { path: true })); lay(sh, 3.585, -0.42, 0.006, 0.02, 0.004, satin(), 'hudFrame'); lay(roundedRectShape(0.292, 0.097, 0.012), 3.585, -0.42, 0.001, 0.01, 0, piano(), 'hudGlass'); }
  { const h = lay(roundedRectShape(0.36, 0.15, 0.03), 3.62, 0.02, 0.008, 0.024, 0.006, satin(), 'speakerFrame');
    const gr = labelMesh(decalMat('dash_perf', 512, 180, (c, W, H) => { c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, W, H); c.fillStyle = '#2c2d30'; for (let y = 0; y < H; y += 9) c.fillRect(0, y, W, 4); }), 0.325, 0.115); gr.position.z = 0.0015; gr.name = 'speakerGrille'; h.add(gr);
    const sen = new THREE.Mesh(new THREE.SphereGeometry(0.011, 20, 10), piano()); sen.scale.z = 0.5; sen.position.set(0.05, -0.02, 0.002); sen.name = 'sunSensor'; h.add(sen); }
  for (const s of [-1, 1]) lay(roundedRectShape(0.16, 0.03, 0.012), 3.74, s * 0.72, 0.004, 0.012, 0.002, satin(), 'demisterGrille');

  // ------------------------------------------------------------- black face
  const cl = { a0: -0.586, a1: -0.254, b0: 0.060, b1: 0.214 };
  const face = box(-0.945, 0.945, 0.030, 0.234, 0.012);
  const vents = [{ a0: -0.836, a1: -0.692, b0: 0.112, b1: 0.198, n: 5 }, { a0: -0.236, a1: -0.186, b0: 0.080, b1: 0.206, n: 9 }, { a0: 0.150, a1: 0.226, b0: 0.092, b1: 0.206, n: 7 }, { a0: 0.752, a1: 0.896, b0: 0.112, b1: 0.198, n: 5 }];
  face.holes.push(hole(cl.a0, cl.a1, cl.b0, cl.b1, 0.034));
  for (const v of vents) face.holes.push(hole(v.a0, v.a1, v.b0, v.b1, 0.007));
  plate(face, 0, 0.022, 0.003, satin(), 'dashFace');
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.2), cavity()), F, 0, 0.132, -0.055, 'dashCavityBack');
  // vaned vents: chrome-edged frame, tilted horizontal vanes, thumb tab
  for (const v of vents) {
    const w = v.a1 - v.a0, h = v.b1 - v.b0, cx = (v.a0 + v.a1) / 2, cy = (v.b0 + v.b1) / 2;
    const ring = roundedRectShape(w + 0.010, h + 0.010, 0.010, { cx, cy }); ring.holes.push(roundedRectShape(w - 0.001, h - 0.001, 0.006, { cx, cy, path: true })); plate(ring, 0.0035, 0.008, 0.0016, piano(), 'ventRing');
    for (let i = 0; i < v.n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(w - 0.002, 0.0024, 0.024), vane()); m.rotation.x = 0.22; add(m, F, cx, v.b0 + (h * (i + 0.5)) / v.n, -0.014, 'ventVane'); }
    for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.0016, h, 0.012), cavity()), F, cx + (i - 1) * w * 0.27, cy, -0.036, 'ventRear');
    plate(roundedRectShape(Math.min(0.022, w * 0.4), 0.013, 0.003, { cx, cy }), 0.005, 0.012, 0.0025, TM.chrome(), 'ventTab');
  }

  // --------------------------------------------------------------- cluster
  const C = frame(FX + Math.sin(TAU) * 0.137 + 0.012, FY + Math.cos(TAU) * 0.137, -0.42, 0.2);
  { const sh = roundedRectShape(0.352, 0.170, 0.040); sh.holes.push(roundedRectShape(0.318, 0.134, 0.022, { path: true })); plate(sh, 0.020, 0.034, 0.006, piano(), 'clusterBezel', C); }
  plate(roundedRectShape(0.326, 0.142, 0.024), 0.0015, 0.01, 0.001, piano(), 'clusterGlass', C);
  const cluster = add(new THREE.Mesh(new THREE.PlaneGeometry(0.306, 0.116), screens.clusterMat), C, 0, 0, 0.0035, 'clusterScreen');
  out.clusterScreen = cluster;

  // -------------------------------------------------------- 12" SYNC screen
  const sb0 = 0.040, sb1 = 0.210, sa0 = -0.166, sa1 = 0.134, sc = (sa0 + sa1) / 2, sm = (sb0 + sb1) / 2;
  plate(box(sa0 - 0.007, sa1 + 0.007, sb0 - 0.006, sb1 + 0.006, 0.010), 0.007, 0.012, 0.003, satin(), 'syncSurround');
  plate(box(sa0, sa1, sb0, sb1, 0.007), 0.0115, 0.01, 0.0015, piano(), 'syncGlass');
  const sync = add(new THREE.Mesh(new THREE.PlaneGeometry(0.2745, 0.1545), screens.syncMat), F, sc, sm + 0.001, 0.0135, 'syncScreen');
  out.syncScreen = sync;
  // switch pod above the screen: hazard + traction control
  plate(box(-0.052, 0.022, 0.2195, 0.2335, 0.003), 0.007, 0.01, 0.0015, piano(), 'podBase');
  const hz = plate(box(-0.050, -0.016, 0.2210, 0.2322, 0.002), 0.0095, 0.006, 0.0012, satin(), 'hazardButton');
  decal(label('hazard', 128, 64, (c) => { c.strokeStyle = '#ff3b30'; c.lineWidth = 6; c.lineJoin = 'round'; for (const r of [24, 11]) { c.beginPath(); c.moveTo(64, 34 - r); c.lineTo(64 + r * 0.95, 34 + r * 0.62); c.lineTo(64 - r * 0.95, 34 + r * 0.62); c.closePath(); c.stroke(); } }), 0.02, 0.01, -0.033, 0.2266, 0.0101, 'hazardIcon');
  plate(box(-0.014, 0.020, 0.2210, 0.2322, 0.002), 0.0095, 0.006, 0.0012, satin(), 'tractionButton');
  out.controls.hazard = hz;

  // chrome accent line: over the face, turning down beside the right-hand vent
  const trim = shapeTrim([[-0.240, 0.2385], [0.236, 0.2385], [0.252, 0.222], [0.252, 0.046]], 0.0028);
  plate(trim, 0.0075, 0.012, 0.0012, TM.chrome(), 'accentLine');
  // panel under the right-hand vent: park brake switch; under the left: 4x4 selector
  plate(box(0.150, 0.228, 0.040, 0.086, 0.005), 0.004, 0.01, 0.002, brushed(), 'parkBrakePanel');
  plate(box(0.170, 0.208, 0.050, 0.076, 0.005), 0.0085, 0.012, 0.003, piano(), 'parkBrakeSwitch');
  decal(label('epb', 128, 64, (c) => { c.lineWidth = 5; c.beginPath(); c.arc(64, 32, 18, 0, 7); c.stroke(); c.font = 'bold 26px Arial'; c.fillText('P', 64, 34); c.beginPath(); c.arc(64, 32, 27, 2.4, 3.9); c.moveTo(82, 14); c.arc(64, 32, 27, -0.74, 0.74); c.stroke(); }), 0.026, 0.013, 0.189, 0.063, 0.0092, 'parkBrakeIcon');
  const knob = (a, b, r, depth, parent, ring = true) => {
    const k = new THREE.Group(); k.position.set(a, b, 0); parent.add(k);
    const body = new THREE.Mesh(new THREE.LatheGeometry([[0, depth], [r * 0.70, depth], [r * 0.76, depth - 0.001], [r * 0.80, depth - 0.004], [r * 0.80, 0], [r, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), knurl()); body.rotation.x = Math.PI / 2; body.name = 'knobBody'; k.add(body);
    if (ring) { const n = 44, geo = new THREE.LatheGeometry([[r * 0.80, 0.002], [r, 0.003], [r * 1.0, depth * 0.72], [r * 0.93, depth * 0.94], [r * 0.80, depth * 0.985]].map(([x, y]) => new THREE.Vector2(x, y)), n * 4), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z), an = Math.atan2(z, x), f = q > r * 0.97 ? 1 - 0.028 * (0.5 + 0.5 * Math.cos(an * n)) : 1; p.setX(i, x * f); p.setZ(i, z * f); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, TM.chromeDS()); m.rotation.x = Math.PI / 2; m.name = 'knobRing'; k.add(m); }
    return k;
  };
  knob(-0.211, 0.056, 0.0165, 0.016, F, false);
  decal(label('4x4', 256, 64, (c) => { c.font = 'bold 30px Arial'; c.fillText('2H  4H  4L', 128, 32); }), 0.04, 0.010, -0.211, 0.0775, 0.0004, 'selectorLabel');

  // -------------------------------------------- brushed ledge + SUPER DUTY
  const ledge = (a0, a1, name) => {
    const P = [[-0.004, 0.0385], [0.0105, 0.0385], [0.0125, 0.0375], [0.0335, 0.0155], [0.0345, 0.0130], [0.0335, 0.0065], [0.030, 0.002], [0.018, -0.001], [-0.004, -0.001]];
    const m = new THREE.Mesh(patch((u, v) => { const a = a0 + (a1 - a0) * u, k = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)), t = k - i, e = ss(a0, a0 + 0.012, a) * ss(a1, a1 - 0.012, a); return [a, P[i][1] + (P[i + 1][1] - P[i][1]) * t, (P[i][0] + (P[i + 1][0] - P[i][0]) * t) * (0.35 + 0.65 * e)]; }, 90, 24), TM.brushedDS ? TM.brushedDS() : brushed());
    m.material.side = THREE.DoubleSide; return add(m, F, 0, 0, 0, name);
  };
  ledge(-0.245, 0.945, 'dashLedge');
  decal(dashSuperDutyMat(), 0.34, 0.0215, 0.60, 0.0270, 0.0236, 'dashSuperDuty').rotation.x = -0.81;

  // ------------------------------------------------------------ HVAC stack
  plate(box(-0.246, 0.252, -0.215, 0.026, 0.012), 0.0, 0.06, 0.006, satin(), 'stackBody');
  // passenger upper bin: lid reveal
  { const s = box(0.272, 0.735, 0.052, 0.222, 0.012); s.holes.push(hole(0.2738, 0.7332, 0.0538, 0.2202, 0.0105)); plate(s, 0.0006, 0.004, 0, cavity(), 'upperBinReveal'); }
  plate(box(-0.176, 0.146, -0.094, -0.004, 0.012), 0.005, 0.012, 0.003, piano(), 'hvacPanel');
  const kn = [[-0.088, -0.0195, 0.0165], [0.050, -0.0195, 0.0165], [-0.134, -0.066, 0.0215], [0.104, -0.066, 0.0215]];
  for (const [a, b, r] of kn) { const k = knob(a, b, r, r * 1.05, F); k.position.z = 0.005; decal(label('kcap' + (r > 0.02 ? (a < 0 ? 'L' : 'R') : a < 0 ? 'V' : 'T'), 96, 96, (c) => { c.font = 'bold 26px Arial'; c.fillText(r > 0.02 ? '70°' : a < 0 ? 'VOL' : 'TUNE', 48, 50); }), r * 1.3, r * 1.3, a, b, 0.0056 + r * 1.05, 'knobCap'); }
  rod([[-0.070, -0.0195, 0.0075], [0.032, -0.0195, 0.0075]], 0.0016, TM.chrome(), 'knobLinkU', F, 8); rod([[-0.111, -0.066, 0.0075], [0.081, -0.066, 0.0075]], 0.0016, TM.chrome(), 'knobLinkL', F, 8);
  decal(label('hvac', 1024, 300, (c) => {
    c.font = 'bold 26px Arial'; const row = (y, arr, x0, dx) => arr.forEach((t, i) => { const x = x0 + i * dx; c.fillStyle = t[1] || '#d9dde2'; c.fillText(t[0], x, y); });
    row(28, [['⏮'], ['⏯'], ['⏭']], 430, 62); row(104, [['AUTO'], ['A/C'], ['MAX'], ['⟳'], ['▲']], 300, 96);
    row(176, [['≋', '#ff6a4a'], ['❄', '#58a6ff'], ['−'], ['✣'], ['+'], ['❄', '#58a6ff'], ['≋', '#ff6a4a']], 300, 70);
    c.fillStyle = '#d9dde2'; c.strokeStyle = 'rgba(217,221,226,0.35)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(335 + i * 70, 158); c.lineTo(335 + i * 70, 194); c.stroke(); }
  }), 0.322, 0.0944, -0.015, -0.046, 0.0056, 'hvacIcons');
  // outlets (12 V / 110 V 400 W) with covers
  for (const [b, k, t] of [[-0.024, '12v', ['12V']], [-0.074, '110v', ['AC 110V', '400W MAX']]]) {
    plate(box(0.176, 0.224, b - 0.022, b + 0.022, 0.006), 0.0035, 0.01, 0.003, satin(), 'outletCover');
    decal(label(k, 128, 128, (c) => { c.font = 'bold 19px Arial'; t.forEach((q, i) => c.fillText(q, 64, 64 + (i - (t.length - 1) / 2) * 24)); }), 0.04, 0.04, 0.2, b, 0.0042, 'outletLabel');
  }
  // start button + exhaust brake, left of the HVAC panel
  const st = new THREE.Group(); st.position.set(-0.211, -0.006, 0.001); st.name = 'startButton'; F.add(st);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0182, 0.0024, 10, 40), TM.chrome()); ring.position.z = 0.004; st.add(ring);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.008, 40), piano()); cap.rotation.x = Math.PI / 2; cap.position.z = 0.002; st.add(cap);
  const capMat = decalMat('startBtn', 128, 128, (c) => { c.fillStyle = '#e8e8e8'; c.textAlign = 'center'; c.font = 'bold 21px Arial'; c.fillText('ENGINE', 64, 50); c.fillText('START', 64, 72); c.fillText('STOP', 64, 94); }, { emissive: 0xffb27a });
  const face2 = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 32), capMat); face2.position.z = 0.0066; st.add(face2);
  out.controls.start = st; out.startCapMat = capMat;
  const eb = plate(box(-0.230, -0.192, -0.060, -0.036, 0.003), 0.004, 0.008, 0.0015, piano(), 'exhaustBrakeButton');
  decal(label('eb', 128, 80, (c) => { c.lineWidth = 5; c.beginPath(); c.arc(64, 38, 19, 0, 7); c.stroke(); c.font = 'bold 20px Arial'; c.fillText('EXH', 64, 40); }), 0.026, 0.016, -0.211, -0.047, 0.0046, 'exhaustBrakeIcon');
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0016, 0.001), new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x33ff55, emissiveIntensity: 0 })); add(led, F, -0.211, -0.0575, 0.0046, 'exhaustBrakeLed');
  out.controls.exhaustBrake = eb; out.ebLed = led;

  // -------------------------------------------- tan lower dash + glovebox
  const tan = mat('dashTan');
  const low = (z0, z1, name) => {
    const P = [[3.60, 1.330], [3.402, 1.330], [3.392, 1.322], [3.388, 1.300], [3.384, 1.240], [3.388, 1.180], [3.402, 1.125], [3.435, 1.078], [3.50, 1.045], [3.70, 1.025]];
    return add(new THREE.Mesh(patch((u, v) => { const z = z0 + (z1 - z0) * u, k = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)), t = k - i, e = 0.012 * (1 - ss(z0, z0 + 0.02, z) * ss(z1, z1 - 0.02, z)), a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * t + e, a[1] + (b[1] - a[1]) * t, z]; }, 40, 36), tanDS()), g, 0, 0, 0, name);
  };
  function tanDS() { if (!cache.has('tanDS')) { const m = tan.clone(); m.name = 'dashTanDS'; m.side = THREE.DoubleSide; cache.set('tanDS', m); } return cache.get('tanDS'); }
  low(0.256, 0.945, 'lowerDashR'); low(-0.945, -0.250, 'lowerDashL');
  // end panels: close the dash off at both doors (with a door open you could look into an empty shell)
  const endPanel = (pts, m, name) => { for (const sd of [-1, 1]) { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), eg = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 8 }); add(new THREE.Mesh(eg, m), g, 0, 0, sd > 0 ? 0.936 : -0.944, name).castShadow = true; } };
  endPanel([[3.930, 1.512], [3.62, 1.512], [3.46, 1.522], [3.425, 1.528], [3.402, 1.335], [3.930, 1.335]], satin(), 'dashEndUpper');
  endPanel([[3.930, 1.333], [3.404, 1.333], [3.396, 1.300], [3.392, 1.240], [3.396, 1.180], [3.410, 1.127], [3.442, 1.082], [3.505, 1.050], [3.705, 1.030], [3.930, 1.030]], tan, 'dashEndLower');
  // glovebox: bottom-hinged door in a dark reveal, black pull
  add(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.196, 0.496), cavity()), g, 3.3855, 1.2, 0.61, 'gloveboxReveal').rotation.z = -0.03;
  const hinge = new THREE.Group(); hinge.position.set(3.386, 1.106, 0.61); hinge.name = 'glovebox'; g.add(hinge);
  const gf = new THREE.Group(); gf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0))); hinge.add(gf);
  add(slab(roundedRectShape(0.488, 0.188, 0.018, { cy: 0.095 }), 0.02, 0.006, tan, 3), gf, 0, 0, 0.007, 'gloveboxDoor');
  { const rs = roundedRectShape(0.062, 0.036, 0.012, { cx: -0.17, cy: 0.155 }); add(slab(rs, 0.006, 0.002, satin(), 2), gf, 0, 0, 0.0092, 'gloveboxPull'); add(slab(roundedRectShape(0.044, 0.016, 0.006, { cx: -0.17, cy: 0.151 }), 0.004, 0.0012, piano(), 2), gf, 0, 0, 0.0108, 'gloveboxLatch'); }
  add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.46), std('gloveboxBin', { color: 0x0c0c0c, roughness: 0.95, side: THREE.BackSide })), g, 3.515, 1.2, 0.61, 'gloveboxBin');
  out.glovebox = hinge;
  // driver knee bolster: contrast seam, headlamp switch panel left of the wheel
  seams.push([(t) => [3.3855, 1.296, -0.93 + 0.66 * t], 84], [(t) => [3.3865, 1.304, 0.275 + 0.65 * t], 82]);
  { const N = seams.reduce((a, q) => a + q[1], 0); stitch((t) => { let k = t * N; for (const [f, n] of seams) { if (k < n) return f(k / n); k -= n; } const [f] = seams[seams.length - 1]; return f(1); }, N, g, 'dashStitching'); }
  const H = frame(3.3805, 1.225, -0.80, -0.02);
  plate(roundedRectShape(0.135, 0.085, 0.012), 0.006, 0.014, 0.004, satin(), 'lampPanel', H);
  const hk = knob(-0.028, 0, 0.019, 0.017, H); hk.position.z = 0.006; hk.name = 'headlampKnob'; out.controls.headlightKnob = hk;
  decal(label('lamps', 128, 128, (c) => { c.lineWidth = 5; c.beginPath(); c.arc(74, 64, 20, -1.4, 1.4); c.closePath(); c.stroke(); for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(24, 64 + i * 13); c.lineTo(62, 64 + i * 13); c.stroke(); } }), 0.02, 0.02, -0.028, 0, 0.0242, 'lampIcon', H);
  const btn = (b, key, draw, nm) => { const m = plate(roundedRectShape(0.034, 0.022, 0.003, { cx: 0.036, cy: b }), 0.0085, 0.008, 0.0015, piano(), nm, H); decal(label(key, 128, 80, draw), 0.026, 0.016, 0.036, b, 0.0092, nm + 'Icon', H); return m; };
  out.controls.fogBtn = btn(0.016, 'fog', (c) => { c.lineWidth = 5; c.beginPath(); c.arc(78, 40, 20, -1.4, 1.4); c.closePath(); c.stroke(); for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(28, 34 + i * 13); c.lineTo(62, 46 + i * 13); c.stroke(); } }, 'fogButton');
  out.controls.cargoBtn = btn(-0.016, 'cargo', (c) => { c.lineWidth = 5; c.strokeRect(34, 40, 60, 22); c.beginPath(); c.moveTo(64, 10); c.lineTo(48, 30); c.moveTo(64, 10); c.lineTo(80, 30); c.moveTo(64, 10); c.lineTo(64, 32); c.stroke(); }, 'cargoLampButton');

  out.labelMat = atlas.mat();                                   // legends: backlit with the ignition on (controls.js)
  const anchor = new THREE.Object3D(); anchor.position.set(3.37, 1.3, -0.2); g.add(anchor); out.dashAnchor = anchor;
  return g;

  /** closed outline of a constant-width band along a polyline (rounded elbows) */
  function shapeTrim(pts, w) {
    const P = []; pts.forEach((p, i) => { if (i === 0 || i === pts.length - 1) { P.push(p); return; } const a = pts[i - 1], b = pts[i + 1], k = 0.45; for (let t = 0; t <= 4; t++) { const u = t / 4, x0 = p[0] + (a[0] - p[0]) * Math.min(k, 0.02 / Math.hypot(a[0] - p[0], a[1] - p[1])), y0 = p[1] + (a[1] - p[1]) * Math.min(k, 0.02 / Math.hypot(a[0] - p[0], a[1] - p[1])), x1 = p[0] + (b[0] - p[0]) * Math.min(k, 0.02 / Math.hypot(b[0] - p[0], b[1] - p[1])), y1 = p[1] + (b[1] - p[1]) * Math.min(k, 0.02 / Math.hypot(b[0] - p[0], b[1] - p[1])); P.push([(1 - u) ** 2 * x0 + 2 * u * (1 - u) * p[0] + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * p[1] + u * u * y1]); } });
    const L = [], R = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([p[0] + nx * w, p[1] + ny * w]); R.push([p[0] - nx * w, p[1] - ny * w]); });
    return shapeFrom([...L, ...R.reverse()]);
  }
}

/** Leather wheel with airbag pad, satin spoke panels, thumb controls and contrast stitching (photo 1524). */
export function buildWheel(rimMat) {
  const w = new THREE.Group(); const R = 0.184;
  const add = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.castShadow = true; w.add(m); return m; };
  const rim = new THREE.TorusGeometry(R, 0.0165, 20, 96), p = rim.attributes.position;   // slightly oval grip section
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 1.12); rim.computeVertexNormals();
  add(new THREE.Mesh(rim, rimMat), 0, 0, 0, 'wheelRim');
  { const n = 150, im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0048, 5, 1), threadW(), n), m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = R - 0.0163; m4.makeRotationZ(a + 0.5).setPosition(Math.cos(a) * r, Math.sin(a) * r, 0.004); im.setMatrixAt(i, m4); } im.name = 'wheelStitch'; w.add(im); }
  // airbag pad: wide shoulders tapering down
  const padS = new THREE.Shape(); padS.moveTo(-0.070, 0.046); padS.bezierCurveTo(-0.045, 0.060, 0.045, 0.060, 0.070, 0.046); padS.bezierCurveTo(0.082, 0.036, 0.080, 0.012, 0.074, -0.010); padS.bezierCurveTo(0.066, -0.040, 0.050, -0.066, 0.030, -0.070); padS.bezierCurveTo(0.012, -0.074, -0.012, -0.074, -0.030, -0.070); padS.bezierCurveTo(-0.050, -0.066, -0.066, -0.040, -0.074, -0.010); padS.bezierCurveTo(-0.080, 0.012, -0.082, 0.036, -0.070, 0.046);
  add(slab(padS, 0.055, 0.014, pad(), 5), 0, 0, 0.052, 'airbagPad');
  const ov = new THREE.Mesh(new THREE.CircleGeometry(0.0275, 48), null); w.userData.oval = ov; add(ov, 0, 0.004, 0.0532, 'wheelOval'); ov.scale.set(1, 0.42, 1);
  const rimO = new THREE.Mesh(new THREE.TorusGeometry(0.0278, 0.0011, 8, 48), TM.chrome()); rimO.scale.set(1, 0.42, 1); add(rimO, 0, 0.004, 0.0532, 'wheelOvalRim');
  for (const s of [-1, 1]) {
    const sp = new THREE.Shape(); sp.moveTo(s * 0.066, 0.026); sp.lineTo(s * 0.176, 0.020); sp.lineTo(s * 0.178, -0.020); sp.lineTo(s * 0.150, -0.034); sp.lineTo(s * 0.062, -0.036); sp.closePath();
    add(slab(sp, 0.022, 0.006, satin(), 3), 0, 0, 0.026, 'wheelSpoke');
    add(slab(roundedRectShape(0.058, 0.044, 0.008, { cx: s * 0.112, cy: -0.004 }), 0.006, 0.002, piano(), 2), 0, 0, 0.0285, 'wheelButtons');
    add(labelMesh(label('wheelbtn' + s, 256, 192, (c) => { c.fillStyle = c.strokeStyle = '#d9dde2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 22px Arial'; const t = s < 0 ? [['SET+', 60, 44], ['RES', 128, 44], ['⏻', 196, 44], ['SET−', 60, 96], ['CNCL', 128, 96], ['GAP', 196, 96], ['−', 60, 152], ['+', 128, 152], ['⏭', 196, 152]] : [['↩', 60, 44], ['▲', 128, 44], ['🎤'.length ? 'MIC' : '', 200, 44], ['◀', 60, 96], ['OK', 128, 96], ['▶', 200, 96], ['VIEW', 60, 152], ['▼', 128, 152], ['☎', 200, 152]]; for (const [q, x, y] of t) c.fillText(q, x, y); c.strokeStyle = 'rgba(217,221,226,0.22)'; c.lineWidth = 2; for (const y of [70, 124]) { c.beginPath(); c.moveTo(20, y); c.lineTo(236, y); c.stroke(); } }), 0.056, 0.042), s * 0.112, -0.004, 0.0290, 'wheelButtonIcons');
    const lo = new THREE.Shape(); lo.moveTo(s * 0.018, -0.060); lo.lineTo(s * 0.040, -0.058); lo.lineTo(s * 0.062, -0.165); lo.lineTo(s * 0.044, -0.176); lo.closePath();
    add(slab(lo, 0.016, 0.004, brushed(), 2), 0, 0, 0.018, 'wheelLowerSpoke');
  }
  return w;
}
