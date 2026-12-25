// Interior LED fixtures — only what the photos show, each switchable on its own lens, OFF at load:
//   4 twin domes on the aisle line (3076) · 2 in the cabover (3079, 3085, 3089) · 1 under the kitchen
//   uppers (2338, 6178) · 1 under the dinette uppers (2340) · 1 in the bath (3073–3075)
//   2 swivel readers flanking the dinette window (3077) · 2 small spots on steel pucks in the nose corners of the bed (3079, 3083, 3089)
// Hood, oven and fridge lights live with their appliances. Everything dies with 12V.
import * as THREE from 'three';
import { createLight, allLights } from '../../core/lights.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat } from './kit.js';
import { twinDome, lensTextures } from './soft.js';
import { OPENINGS, CEIL } from '../../layout.js';
import { M, ceilAt } from './bath/mold.js';
import { tube as gtube, rbox } from '../../core/geom.js';

const GLOW = 1.4;

export function buildLights(ctx) {
  const { app, root } = ctx;
  const white = lmat('whitePlastic');

  // Every dome in the camper is the same product: one white pillow with a clear checkered lens on each half and a
  // push button on the white strip between them (3076, 3079, 3093, 2338): off, one lens, both lenses (user). Long axis along local x.
  const dome = (id, label, pos, { rotY = 0, tilt = 0, roll = 0, group = 'Lights', intensity = 1.0, distance = 3.8 } = {}) => {
    const g = new THREE.Group(); g.name = 'twinDome'; g.userData.static = true; g.position.set(...pos); g.rotation.set(0, rotY, tilt, 'ZYX'); if (roll) g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), roll)); root.add(g);      // roll: on a ceiling that falls sideways
    const p = twinDome();
    const base = new THREE.Mesh(p.base, white), bar = new THREE.Mesh(p.button, white); base.receiveShadow = true; g.add(base, bar);
    const lenses = p.lenses.map((q) => { const l = new THREE.Mesh(q, new THREE.MeshStandardMaterial()); g.add(l); return l; });
    const fx = createLight({ id, label, group, parent: g, position: [0, -0.075, 0], kind: 'point', color: 0xf3f6ff, intensity, distance, lenses, lensGlow: 4.0, soft: true, halves: [-0.064, -0.075, 0], clickTargets: [...lenses, bar, base] });
    for (const m of [fx.lensMat, fx.lensMat2]) { const t = lensTextures(); Object.assign(m, { name: 'domeLens', map: t.map, emissiveMap: t.glow, bumpMap: t.bump, bumpScale: 0.35, roughness: 0.22, needsUpdate: true }); }
    return fx;
  };
  // Dinette reader (3077; all silver: user): flat round nickel base with a small push button, a short six-sided stem, and a small spot that
  // widens into a bright ribbed collar round the lens
  const reader = (id, label, pos, target, usb, group = 'Lights') => {
    const g = new THREE.Group(); g.userData.static = true; g.name = 'dinetteReader'; g.position.set(...pos); root.add(g);
    const nickel = mat('satinNickel'), put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const turn = (P, n = 36) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
    const base = put(turn([[0, -0.0145], [0.0325, -0.0145], [0.0352, -0.0135], [0.0360, -0.0115], [0.0360, 0]]), nickel);
    const btn = put(new THREE.BoxGeometry(0.0075, 0.0055, 0.003), nickel); btn.position.set(Math.sin(0.42) * 0.0362, -0.0088, Math.cos(0.42) * 0.0362); btn.rotation.y = 0.42;
    // a USB socket in the edge of the base, in a rounded bright frame (3109, 3077); usb: where on the edge
    for (const [w, h, d, r, o, m] of [[0.0190, 0.0112, 0.0060, 0.0022, 0.0345, nickel], [0.0130, 0.0056, 0.0010, 0, 0.0373, lmat('black')]]) { const q = put(r ? rbox(w, h, d, m, { r }).geometry : new THREE.BoxGeometry(w, h, d), m); q.position.set(Math.sin(usb) * o, -0.0070, Math.cos(usb) * o); q.rotation.y = usb; }
    const stem = put(new THREE.CylinderGeometry(0.0050, 0.0050, 0.027, 6), nickel); stem.position.y = -0.0275;
    const joint = new THREE.Vector3(0, -0.047, 0), dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos)).sub(joint).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir), at = (t) => joint.clone().addScaledVector(dir, t);
    const ball = put(new THREE.SphereGeometry(0.0062, 16, 12), nickel); ball.position.copy(joint);
    const body = put(turn([[0.0170, -0.0200], [0.0140, 0.0060], [0.0128, 0.0090], [0, 0.0095]]), nickel); body.quaternion.copy(q); body.position.copy(at(0.006));
    const collar = put(turn([[0.0184, -0.0345], [0.0206, -0.0345], [0.0210, -0.0330], [0.0204, -0.0300], [0.0206, -0.0285], [0.0196, -0.0255], [0.0198, -0.0240], [0.0188, -0.0210], [0.0168, -0.0195]]), mat('chrome')); collar.quaternion.copy(q); collar.position.copy(at(0.006));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0184, 28), new THREE.MeshStandardMaterial()); lens.position.copy(at(0.0400)); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    const local = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos));
    return createLight({ id, label, group, parent: g, position: lens.position.toArray(), kind: 'spot', target: local.toArray(), angle: 0.5, penumbra: 0.7, color: 0xf4f6ff, intensity: 0.6, distance: 3, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, body, collar, base, btn] });
  };
  // Bed reader (3079, 3083, 3089): a satin steel puck screwed to the linen wall in the corner between the window trim and the sloping
  // nose, a short arm, a small spot with a bright collar, and a black USB cord hanging from the puck.
  const bedReader = (id, label, side, [cx, cy], target) => {
    const g = new THREE.Group(); g.userData.static = true; g.name = 'bedReader'; root.add(g);
    const W = (u, y, d) => new THREE.Vector3(cx + u, cy + y, side * (K.zR + 0.0030 - d));                                                       // u toward the nose, d out from the wall
    const wallQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -side)), nickel = mat('satinNickel'), black = lmat('black');
    const put = (geo, m, p, q) => { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); if (q) o.quaternion.copy(q); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), bar = (a, b, r, m) => put(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 14), m, a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const puck = put(lathe([[0.0365, 0], [0.0365, 0.0105], [0.0355, 0.0130], [0.0320, 0.0150], [0.0200, 0.0178], [0.0080, 0.0188], [0, 0.0190]]), nickel, W(0, 0, 0), wallQ);
    for (const u of [-0.016, 0.016]) put(new THREE.CylinderGeometry(0.0030, 0.0030, 0.002, 14), mat('chrome'), W(u, 0.004, 0.0186), wallQ);
    const joint = W(0.040, 0.016, 0.050); bar(W(0.006, 0.006, 0.014), joint, 0.0048, nickel); put(new THREE.SphereGeometry(0.0075, 18, 12), nickel, joint);
    // spot: rounded cap, slim body (all silver: user), wide collar round the reflector; aimed at the pillow
    const dir = new THREE.Vector3(...target).sub(joint).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir), at = (t) => joint.clone().addScaledVector(dir, t);
    const cap = put(lathe([[0, 0.012], [0.0120, 0.0115], [0.0135, 0.009], [0.0138, -0.002]].reverse(), 32), nickel, at(0), q), body = put(lathe([[0.0138, 0], [0.0160, -0.030], [0.0165, -0.036], [0.0215, -0.040], [0.0222, -0.043], [0.0222, -0.055], [0.0208, -0.057], [0.0195, -0.055], [0.0120, -0.040], [0, -0.038]].reverse(), 40), nickel, at(0), q);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0190, 32), new THREE.MeshStandardMaterial()); lens.position.copy(at(0.0535)); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    // cord: plug under the puck, a loose fall to the ledge, then along the wall into the corner
    put(new THREE.BoxGeometry(0.0085, 0.017, 0.0065), black, W(0, -0.0440, 0.0075));
    const ly = K.PLAT + 0.2775, nx = 3.247 - cx; put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([W(0, -0.050, 0.0075), W(0.004, -0.110, 0.010), W(-0.010, -0.220, 0.016), W(0.006, -0.330, 0.020), W(0.030, ly - cy + 0.035, 0.024), W(0.075, ly - cy, 0.030), W(0.180, ly - cy, 0.026), W(Math.min(nx, 0.34), ly - cy, 0.014)], false, 'centripetal'), 90, 0.0021, 7), black);
    return createLight({ id, label, group: 'Bed', parent: g, position: lens.position.toArray(), kind: 'spot', target, angle: 0.45, penumbra: 0.7, color: 0xfff0dc, intensity: 0.6, distance: 2.5, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, body, cap, puck] });
  };

  const L = {};
  // exactly 4 on the main ceiling, on one line near the aisle centre, long axis across (3076): one ahead of
  // the AC shroud, three between it and the entry door; the MaxxFan sits between the 3rd and 4th
  [[1.095, 'front, by the bed'], [-0.213, 'galley'], [-0.765, 'mid'], [-1.825, 'entry']].forEach(([x, nm], i) => { L['aisle' + i] = dome(`int.ceiling${i + 1}`, `Ceiling light ${i + 1} (${nm})`, [x, K.CEIL - 0.0035, 0], { rotY: Math.PI / 2 }); });
  L.kitchenUnder = dome('int.kitchenUnder', 'Kitchen under-cabinet light', [0.718, K.upperBot - 0.0155, 0.865], { intensity: 0.6, distance: 2.6 });
  const DU = ctx.dinetteUppers;
  const du = DU.x, duY = DU.bottom - 0.001;
  const dw = DU.window || [-0.60, 0.41];                    // a swivel reader at each end of the uppers, in the corners, the dome under the joint between the two doors (3077)
  L.dinetteUnder = dome('int.dinetteUnder', 'Dinette under-cabinet light', [(DU.x[0] + DU.x[1]) / 2 - 0.025, duY, -0.930], { intensity: 0.6, distance: 2.6 });
  // the readers' places from two photos each (3109 with 3077, 3077 with 2340: the lines of sight meet within 3 mm); as white as the domes (3077)
  L.dinetteReaderRear = reader('int.dinetteReaderRear', 'Dinette reading light (rear)', [-0.555, duY, -0.982], [DU.x[0] + 0.40, K.tableTop, -0.70], 0.937);
  L.dinetteReaderFront = reader('int.dinetteReaderFront', 'Dinette reading light (front)', [1.137, duY, -0.930], [DU.x[1] - 0.42, K.tableTop, -0.70], -0.405);
  // two in the cabover, one over each side window, long axis across, on the flat strip between the padded rib and the side wall (3079, 3085, 3089)
  for (const [k, side, nm] of [['L', -1, 'driver'], ['R', 1, 'passenger']]) L['cabover' + k] = dome(k === 'L' ? 'int.caboverL' : 'int.cabover', `Cabover ceiling light (${nm})`, [2.355, K.ceil(2.355, 0.914) + 0.0032, side * 0.914], { rotY: Math.PI / 2, tilt: -0.101, roll: side * Math.atan((K.ceil(2.355, 0.864) - K.ceil(2.355, 0.964)) / 0.1), group: 'Bed', intensity: 0.7, distance: 3.2 });
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {      // in the corner under the two valances, clear of both
    const w = OPENINGS.windows[key];
    L['gooseneck' + side] = bedReader(side < 0 ? 'int.readerBedLeft' : 'int.readerBedRight', `Bed reading light (${side < 0 ? 'driver' : 'passenger'})`, side, [w.x[1] + 0.071, w.y[1] - 0.089], [w.x[1] - 0.10, K.PLAT + 0.25, side * 0.50]);
  }
  L.bath = dome('int.bath', 'Bathroom light', [-1.205, ceilAt(-0.86) - 0.0015, -0.86], { rotY: Math.PI / 2, roll: -Math.atan(M.fall), intensity: 0.8, distance: 3 });
  ctx.lights = L;

  let had = true;
  app.onUpdate(() => {
    const p = has12V();
    let n = 0;
    for (const f of allLights()) if (f.id.startsWith('int.') && f.on) n += f.level / f.most;
    setLoad('interiorLights', p ? n * 0.5 : 0);
    if (p === had) return;
    had = p;
    for (const f of allLights()) if (f.id.startsWith('int.')) f.setDim(p ? 1 : 0);
  });
  return L;
}
