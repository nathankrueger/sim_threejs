// Interior LED fixtures — only what the photos show, each switchable on its own lens, OFF at load:
//   4 twin domes on the aisle line (3076) · 2 in the cabover (3079, 3085, 3089) · 1 under the kitchen
//   uppers (2338, 6178) · 1 under the dinette uppers (2340) · 1 in the bath (3073–3075)
//   2 swivel readers flanking the dinette window (3077) · 2 small spots on steel plates in the nose corners of the bed (3079, 3083, 3089)
// Hood, oven and fridge lights live with their appliances. Everything dies with 12V.
import * as THREE from 'three';
import { createLight, allLights } from '../../core/lights.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat, mergeAt, boxGeo } from './kit.js';
import { twinDome, lensTextures } from './dome-light.js';
import { OPENINGS } from '../../layout.js';
import { M, ceilAt } from './bath/mold.js';
import { rbox } from '../../core/geom.js';

const GLOW = 1.4;
let _steel = null;
/** brushed steel that shows the light falling on it, not only the dark room it mirrors (3079, 3083) */
const readerSteel = () => (_steel ||= Object.assign(mat('satinNickel').clone(), { name: 'readerSteel', metalness: 0.55, roughness: 0.36, color: new THREE.Color(0xb4b2ad) }));
let _facets = null;
/** the reflector of a small halogen bulb seen from below or from the side: rings of facets round a burnt-out middle, fading to the edge (3079, 3083) */
function facets() {
  if (_facets) return _facets; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#4a4c4e'; g.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 7; j++) { const r0 = 62 - j * 8, r1 = r0 - 8; for (let i = 0; i < 24; i++) { const a = (i + (j % 2) / 2) / 24 * Math.PI * 2, b = a + Math.PI / 12, v = Math.min(255, 70 + j * 24 + ((i * 7 + j * 5) % 5) * 22); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(64, 64, r0, a, b); g.arc(64, 64, r1, b, a, true); g.fill(); } }
  const q = g.createRadialGradient(64, 64, 4, 64, 64, 46); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  _facets = new THREE.CanvasTexture(c); _facets.colorSpace = THREE.SRGBColorSpace; _facets.anisotropy = 8; return _facets;
}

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
  // The head of a reading lamp, the same over the bed and at the dinette (owner, 780): along its axis (y up, turned by q, its closed end at `top`) a brushed barrel, beside it a flat strap that carries a wide
  // ring under it, between barrel and ring the glass reflector of the bulb
  const spotHead = (g, put, top, q, nickel) => {
    const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), n);
    // along the axis, y up: a closed barrel 3 cm across and 5 long, open below; the ring under it
    const body = put(mergeAt([[lathe([[0, 0.0020], [0.0132, 0.0016], [0.0148, 0], [0.0150, -0.0020], [0.0150, -0.0480], [0.0142, -0.0484], [0.0138, -0.0440]], 32), [0, 0, 0]], [lathe([[0.0272, -0.0560], [0.0284, -0.0556], [0.0288, -0.0572], [0.0288, -0.0664], [0.0282, -0.0680], [0.0270, -0.0676], [0.0272, -0.0560]], 40), [0, 0, 0]]]), mat('satinNickel'), top, q);      // brushed and dark like the plate: chrome shone white in its own light (3079, 3083)
    { const s = new THREE.Group(); s.position.copy(top); s.quaternion.copy(q); s.userData.static = true; g.add(s); const f = new THREE.Mesh(mergeAt([[boxGeo(0.0024, 0.0470, 0.0110, { r: 0.0008, tile: 1 }), [0.0162, -0.0235, 0]], [boxGeo(0.0136, 0.0020, 0.0110, { r: 0.0008, tile: 1 }), [0.0220, -0.0468, 0]], [boxGeo(0.0024, 0.0200, 0.0110, { r: 0.0008, tile: 1 }), [0.0286, -0.0560, 0]]]), nickel); f.castShadow = true; s.add(f); }
    // the bulb: a cone of small facets (its picture), bright in the middle
    const cone = lathe([[0.0136, -0.0440], [0.0190, -0.0490], [0.0236, -0.0560], [0.0250, -0.0620], [0.0246, -0.0640]], 32);
    const lens = put(mergeAt([[cone, [0, 0, 0]], [new THREE.CircleGeometry(0.0246, 36).rotateX(Math.PI / 2), [0, -0.0640, 0]]]), new THREE.MeshStandardMaterial(), top, q); lens.castShadow = false;
    return { body, lens };
  };
  const plateGeo = () => new THREE.LatheGeometry([[0, 0.0190], [0.0080, 0.0188], [0.0200, 0.0178], [0.0320, 0.0150], [0.0355, 0.0130], [0.0365, 0.0105], [0.0365, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 40), glassy = (l) => { const t = facets(); Object.assign(l.lensMat, { name: 'readerLens', map: t, emissiveMap: t, roughness: 0.22, needsUpdate: true }); return l; };
  // Dinette reader: the bed's lamp, hanging from the underside of the uppers (3077; owner, 780: it had been another model): domed steel plate with two screws and a USB socket in its edge (3109, 3077; usb: where
  // on the edge), a short straight arm, the same head, turned to the table
  const reader = (id, label, pos, target, usb, group = 'Lights') => {
    const g = new THREE.Group(); g.userData.static = true; g.name = 'dinetteReader'; g.position.set(...pos); root.add(g);
    const UP = new THREE.Vector3(0, 1, 0), nickel = readerSteel(), put = (geo, m, p, q) => { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); if (q) o.quaternion.copy(q); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, down = new THREE.Quaternion().setFromUnitVectors(UP, UP.clone().negate());
    const base = put(plateGeo(), nickel, null, down); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 14), mat('chrome'), new THREE.Vector3(Math.sin(usb + s * 1.571) * 0.0180, -0.0178, Math.cos(usb + s * 1.571) * 0.0180));
    for (const [w, h, d, r, o, m] of [[0.0190, 0.0100, 0.0060, 0.0022, 0.0345, nickel], [0.0130, 0.0056, 0.0010, 0, 0.0373, lmat('black')]]) { const q = put(r ? rbox(w, h, d, m, { r }).geometry : new THREE.BoxGeometry(w, h, d), m); q.position.set(Math.sin(usb) * o, -0.0058, Math.cos(usb) * o); q.rotation.y = usb; }
    const end = new THREE.Vector3(0, -0.0660, 0), local = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos)), dir = local.clone().sub(end).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP.clone().negate(), dir), top = end.clone().addScaledVector(dir, -0.0060), at = (t) => top.clone().addScaledVector(dir, t);
    put(new THREE.CylinderGeometry(0.0040, 0.0040, 0.0540, 14), nickel, new THREE.Vector3(0, -0.0410, 0)); const { body, lens } = spotHead(g, put, top, q, nickel);
    return glassy(createLight({ id, label, group, parent: g, position: at(0.0660).toArray(), kind: 'spot', target: local.toArray(), angle: 0.5, penumbra: 0.7, color: 0xf4f6ff, intensity: 0.6, distance: 3, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, body, base] }));
  };
  // Bed reader (3079, 3083, 3084, 3089; all silver: user): a domed steel plate screwed to the linen in the corner between window trim and nose, a short straight arm from its upper half,
  // and right in front of the plate a brushed barrel that hangs nearly straight down. A flat strap carries a wide ring under it; between barrel and ring one sees the glass reflector of the
  // bulb. It throws its light down the wall. A black cord hangs free from the plug under the plate, over the front lid and its corner, down behind the pillow.
  const bedReader = (id, label, side, [cx, cy]) => {
    const g = new THREE.Group(); g.userData.static = true; g.name = 'bedReader'; root.add(g);
    const W = (u, y, d) => new THREE.Vector3(cx + u, cy + y, side * (K.zR + 0.0030 - d));                                                       // u toward the nose, d out from the wall
    const UP = new THREE.Vector3(0, 1, 0), wallQ = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, 0, -side)), nickel = readerSteel(), chrome = mat('chrome'), black = lmat('black');
    const put = (geo, m, p, q) => { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); if (q) o.quaternion.copy(q); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, bar = (a, b, r, m) => put(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 14), m, a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
    const puck = put(plateGeo(), nickel, W(0, 0, 0), wallQ);
    for (const u of [-0.0150, 0.0150]) put(new THREE.CylinderGeometry(0.0036, 0.0036, 0.002, 14), chrome, W(u, 0.0100, 0.0180), wallQ);
    const top = W(0.006, 0.036, 0.086), dir = W(0.023, -0.022, 0.097).sub(top).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP.clone().negate(), dir), at = (t) => top.clone().addScaledVector(dir, t);      // its axis: 17 degrees toward the nose
    bar(W(0.002, 0.020, 0.014), W(0.005, 0.0290, 0.078), 0.0040, nickel);
    const { body, lens } = spotHead(g, put, top, q, nickel);
    put(new THREE.BoxGeometry(0.0085, 0.0170, 0.0065), black, W(0, -0.0440, 0.0075));
    // the cord: free fall in a slack curve to the nose, across the front lid, over its corner (on the driver's side taken for the same: no photo)
    const lid = K.PLAT + 0.2962 + 0.0021, w = (x, y, z) => new THREE.Vector3(x, y, side * z), P = [W(0, -0.0500, 0.0075), W(0.002, -0.0900, 0.0110), W(0.006, -0.1700, 0.0220), w(cx + 0.030, 2.640, 1.135), w(cx + 0.062, 2.555, 1.105), w(cx + 0.096, lid + 0.006, 1.062), w(2.885, lid, 1.044), w(2.906, lid - 0.0080, 1.018), w(2.932, lid - 0.0080, 0.985), w(2.957, lid + 0.0008, 0.952), w(2.990, lid + 0.0010, 0.890), w(3.004, lid + 0.0012, 0.849), w(3.008, lid + 0.0010, 0.8375), w(3.0105, lid - 0.0020, 0.8306), w(3.012, lid - 0.0140, 0.8296), w(3.0135, lid - 0.0200, 0.8262), w(3.016, lid - 0.0204, 0.8190),
      w(3.0175, lid - 0.0206, 0.8135), w(3.0190, lid - 0.0236, 0.8096), w(3.0205, lid - 0.0340, 0.8088), w(3.024, lid - 0.0650, 0.8070),      // down the lid's front, across the ledge's border and round its edge (owner, 776: it went through both)
      w(3.030, K.PLAT + 0.170, 0.775)];
    // it lies on the lid: with the lid up it has been laid aside, along the wall into the corner
    const ly = K.PLAT + 0.2775 - cy, Q = [W(0, -0.0500, 0.0075), W(0.004, -0.110, 0.010), W(-0.010, -0.220, 0.016), W(0.006, -0.330, 0.020), W(0.030, ly + 0.035, 0.024), W(0.075, ly, 0.030), W(0.180, ly, 0.026), W(Math.min(3.247 - cx, 0.34), ly, 0.014)];
    const cords = [P, Q].map((p, i) => { const o = put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), 100, 0.0020, 6), black); o.name = 'readerCord'; o.userData.noMerge = o.userData.noPick = true; o.visible = !i; return o; }), lid2 = ctx.ledgeLids?.[side * 2];
    if (lid2) app.onUpdate(() => { const up = lid2.act.raw > 0 || lid2.act.moving; cords[0].visible = !up; cords[1].visible = up; });
    const l = createLight({ id, label, group: 'Bed', parent: g, position: at(0.0660).toArray(), kind: 'spot', target: at(1).add(new THREE.Vector3(0, 0, side * 0.10)).toArray(), angle: 0.62, penumbra: 0.75, color: 0xfff0dc, intensity: 0.6, distance: 2.5, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, body, puck] });
    return glassy(l);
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
    L['gooseneck' + side] = bedReader(side < 0 ? 'int.readerBedLeft' : 'int.readerBedRight', `Bed reading light (${side < 0 ? 'driver' : 'passenger'})`, side, [w.x[1] + 0.085, w.y[1] - 0.092]);
  }
  L.bath = dome('int.bath', 'Bathroom light', [OPENINGS.roof.bathFan.x + 0.2125 + 0.0030 + 0.0570, ceilAt(-0.86) - 0.0015, -0.86], { rotY: Math.PI / 2, roll: -Math.atan(M.fall), intensity: 0.8, distance: 3 });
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
